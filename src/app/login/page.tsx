"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/format";
import { btnCls, inputCls } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [setUp, setSetUp] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ setUp: boolean; authed: boolean }>("/api/auth/status")
      .then((s) => {
        if (s.authed) router.replace("/");
        else setSetUp(s.setUp);
      })
      .catch(() => setSetUp(true));
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (setUp === false && password !== confirm) {
      setError("Passwords don't match");
      return;
    }
    setBusy(true);
    try {
      await api(setUp ? "/api/auth/login" : "/api/auth/setup", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (setUp === null) {
    return <div className="flex h-screen items-center justify-center text-muted">Loading…</div>;
  }

  return (
    <div className="flex h-screen items-center justify-center">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-surface border hairline p-8">
        <div className="mb-6 text-center">
          <div className="text-3xl">🚀</div>
          <h1 className="mt-2 text-xl font-semibold">Rocket</h1>
          <p className="mt-1 text-sm text-muted">
            {setUp
              ? "Enter your password to unlock your finances."
              : "First launch — create a password to protect your data."}
          </p>
        </div>
        <div className="space-y-3">
          <input
            type="password"
            className={inputCls}
            placeholder={setUp ? "Password" : "Create password (8+ characters)"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
          {setUp === false && (
            <input
              type="password"
              className={inputCls}
              placeholder="Confirm password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          )}
          {error && <p className="text-sm text-critical">{error}</p>}
          <button className={`${btnCls} w-full`} disabled={busy || password.length < (setUp ? 1 : 8)}>
            {busy ? "…" : setUp ? "Unlock" : "Create & unlock"}
          </button>
        </div>
        {setUp === false && (
          <p className="mt-4 text-xs text-muted">
            Your data stays on this machine in an encrypted-key protected local database. Nothing is
            uploaded anywhere unless you connect a bank or ask the AI advisor.
          </p>
        )}
      </form>
    </div>
  );
}
