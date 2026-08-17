import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, getSetting, setSetting } from "./db";
import { sha256, randomHex, hexToBytes, bytesToHex, constantTimeEqual } from "./crypto";
import { SESSION_COOKIE } from "./auth-constants";

export { SESSION_COOKIE };
const SESSION_DAYS = 7;

// --- password hashing (PBKDF2-SHA256 via Web Crypto — Workers-compatible) ---

const PBKDF2_ITERATIONS = 100_000;

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as unknown as ArrayBuffer, iterations },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2:${PBKDF2_ITERATIONS}:${bytesToHex(salt)}:${bytesToHex(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterStr, saltHex, hashHex] = stored.split(":");
  if (scheme !== "pbkdf2" || !iterStr || !saltHex || !hashHex) return false;
  const hash = await pbkdf2(password, hexToBytes(saltHex), Number(iterStr));
  return constantTimeEqual(hash, hexToBytes(hashHex));
}

export async function isSetUp(): Promise<boolean> {
  return (await getSetting("password_hash")) !== null;
}

export async function setPassword(password: string): Promise<void> {
  await setSetting("password_hash", await hashPassword(password));
}

export async function checkPassword(password: string): Promise<boolean> {
  const stored = await getSetting("password_hash");
  if (!stored) return false;
  return verifyPassword(password, stored);
}

// --- sessions ---

export async function createSession(): Promise<string> {
  const token = randomHex(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  const db = await getDb();
  await db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  await db
    .prepare("INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)")
    .bind(await sha256(token), expires)
    .run();
  return token;
}

export async function destroySession(token: string): Promise<void> {
  const db = await getDb();
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
}

export async function isValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const db = await getDb();
  const row = await db
    .prepare("SELECT id FROM sessions WHERE token_hash = ? AND expires_at > datetime('now')")
    .bind(await sha256(token))
    .first();
  return !!row;
}

export async function requireAuth(): Promise<NextResponse | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!(await isValidSession(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export function sessionCookieOptions(maxAgeSeconds = SESSION_DAYS * 86400) {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

// --- simple in-memory rate limiter (per-isolate; login brute-force slowdown) ---

const attempts = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, max = 10, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
}
