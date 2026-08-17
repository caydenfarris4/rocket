import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isSetUp, isValidSession, SESSION_COOKIE } from "@/lib/auth";

export async function GET() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return NextResponse.json({ setUp: await isSetUp(), authed: await isValidSession(token) });
}
