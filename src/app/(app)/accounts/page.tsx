"use client";

import { useCallback, useEffect, useState } from "react";
import Script from "next/script";
import { api, usd } from "@/lib/format";
import { Card, PageHeader, Empty, Field, inputCls, btnCls, btnGhostCls } from "@/components/ui";

interface Account {
  id: number;
  name: string;
  type: string;
  institution: string | null;
  balance: number;
  mask: string | null;
  plaid_item_id: number | null;
  updated_at: string;
}

interface PlaidItem {
  id: number;
  institution: string | null;
  created_at: string;
}

declare global {
  interface Window {
    Plaid?: {
      create: (opts: {
        token: string;
        onSuccess: (public_token: string, metadata: { institution?: { name?: string } }) => void;
        onExit: () => void;
      }) => { open: () => void };
    };
  }
}

const ACCOUNT_TYPES = ["checking", "savings", "credit", "investment", "retirement", "property", "loan", "other"];

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [plaid, setPlaid] = useState<{ configured: boolean; items: PlaidItem[] } | null>(null);
  const [form, setForm] = useState({ name: "", type: "checking", institution: "", balance: "" });
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Account[]>("/api/accounts").then(setAccounts).catch((e) => setError(e.message));
    api<{ configured: boolean; items: PlaidItem[] }>("/api/plaid/items").then(setPlaid).catch(() => {});
  }, []);
  useEffect(load, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/api/accounts", {
        method: "POST",
        body: JSON.stringify({ ...form, balance: Number(form.balance) || 0 }),
      });
      setForm({ name: "", type: form.type, institution: "", balance: "" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function updateBalance(id: number, balance: number) {
    await api(`/api/accounts/${id}`, { method: "PATCH", body: JSON.stringify({ balance }) });
    load();
  }

  async function remove(id: number) {
    await api(`/api/accounts/${id}`, { method: "DELETE" });
    load();
  }

  async function connectBank() {
    setError("");
    setBusy(true);
    try {
      const { link_token } = await api<{ link_token: string }>("/api/plaid/link-token", { method: "POST" });
      if (!window.Plaid) throw new Error("Plaid Link script hasn't loaded yet — try again in a second.");
      const handler = window.Plaid.create({
        token: link_token,
        onSuccess: async (public_token, metadata) => {
          try {
            const r = await api<{ accounts: number }>("/api/plaid/exchange", {
              method: "POST",
              body: JSON.stringify({ public_token, institution: metadata.institution?.name }),
            });
            setStatus(`Connected! Imported ${r.accounts} account(s). Syncing transactions…`);
            await api("/api/plaid/sync", { method: "POST" }).catch(() => {});
            setStatus("Bank connected and transactions synced.");
            load();
          } catch (err) {
            setError((err as Error).message);
          }
        },
        onExit: () => setBusy(false),
      });
      handler.open();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sync() {
    setError("");
    setStatus("Syncing…");
    try {
      const r = await api<{ added: number; removed: number }>("/api/plaid/sync", { method: "POST" });
      setStatus(`Sync complete — ${r.added} transactions added/updated.`);
      load();
    } catch (err) {
      setStatus("");
      setError((err as Error).message);
    }
  }

  async function disconnect(id: number) {
    await api(`/api/plaid/items/${id}`, { method: "DELETE" });
    setStatus("Bank disconnected and access revoked.");
    load();
  }

  const total = accounts.reduce(
    (s, a) => s + (a.type === "credit" || a.type === "loan" ? -a.balance : a.balance),
    0
  );

  return (
    <>
      <Script src="https://cdn.plaid.com/link/v2/stable/link-initialize.js" strategy="lazyOnload" />
      <PageHeader title="Accounts & Banks" sub="Track balances by hand or link real accounts through Plaid." />

      <Card title="Real bank connections (Plaid)" className="mb-4">
        {plaid && !plaid.configured ? (
          <div className="text-sm text-ink2">
            <p>
              Plaid isn&apos;t configured yet. Get free API keys at{" "}
              <span className="text-accent">dashboard.plaid.com</span>, then add to{" "}
              <code className="rounded bg-raised px-1.5 py-0.5 text-xs">.env.local</code>:
            </p>
            <pre className="mt-2 rounded-lg bg-raised p-3 text-xs text-muted">
{`PLAID_CLIENT_ID=your_client_id
PLAID_SECRET=your_sandbox_secret
PLAID_ENV=sandbox`}
            </pre>
            <p className="mt-2 text-xs text-muted">
              Start with sandbox (fake banks, credentials user_good / pass_good) and switch PLAID_ENV to
              production when approved. Access tokens are stored AES-256-GCM encrypted.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              <button className={btnCls} onClick={connectBank} disabled={busy}>
                + Connect a bank
              </button>
              {plaid && plaid.items.length > 0 && (
                <button className={btnGhostCls} onClick={sync}>
                  ↻ Sync transactions & balances
                </button>
              )}
            </div>
            {plaid && plaid.items.length > 0 && (
              <ul className="mt-4 divide-y divide-grid">
                {plaid.items.map((i) => (
                  <li key={i.id} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {i.institution || "Bank"}{" "}
                      <span className="text-xs text-muted">connected {i.created_at.slice(0, 10)}</span>
                    </span>
                    <button
                      onClick={() => disconnect(i.id)}
                      className="text-xs text-muted hover:text-critical"
                    >
                      Disconnect & revoke
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {status && <p className="mt-3 text-sm text-good">{status}</p>}
        {error && <p className="mt-3 text-sm text-critical">{error}</p>}
      </Card>

      <Card title="Add a manual account" className="mb-4">
        <form onSubmit={add} className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label="Name">
            <input className={inputCls} placeholder="Checking" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label="Type">
            <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {ACCOUNT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Institution">
            <input className={inputCls} placeholder="Chase" value={form.institution}
              onChange={(e) => setForm({ ...form, institution: e.target.value })} />
          </Field>
          <Field label="Balance ($)">
            <input type="number" step="0.01" className={inputCls} value={form.balance}
              onChange={(e) => setForm({ ...form, balance: e.target.value })} required />
          </Field>
          <div className="flex items-end">
            <button className={`${btnCls} w-full`}>Add</button>
          </div>
        </form>
      </Card>

      <Card title={`All accounts · net ${usd(total)}`}>
        {accounts.length === 0 ? (
          <Empty>No accounts yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted">
                  <th className="pb-2 pr-4 font-medium">Account</th>
                  <th className="pb-2 pr-4 font-medium">Type</th>
                  <th className="pb-2 pr-4 font-medium">Institution</th>
                  <th className="pb-2 pr-4 text-right font-medium">Balance</th>
                  <th className="pb-2 pr-4 font-medium">Updated</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-grid">
                {accounts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-4">
                      {a.name}
                      {a.mask && <span className="ml-1 text-xs text-muted">••{a.mask}</span>}
                      {a.plaid_item_id && (
                        <span className="ml-2 rounded bg-raised px-1.5 py-0.5 text-[10px] text-muted">linked</span>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-muted">{a.type}</td>
                    <td className="py-2 pr-4 text-muted">{a.institution || "—"}</td>
                    <td className="py-2 pr-4 text-right">
                      {a.plaid_item_id ? (
                        <span className="tabular-nums">{usd(a.balance, 2)}</span>
                      ) : (
                        <input
                          type="number"
                          step="0.01"
                          defaultValue={a.balance}
                          onBlur={(e) => {
                            const v = Number(e.target.value);
                            if (v !== a.balance) updateBalance(a.id, v);
                          }}
                          className="w-28 rounded-md bg-raised border border-baseline px-2 py-1 text-right text-sm tabular-nums"
                        />
                      )}
                    </td>
                    <td className="py-2 pr-4 text-xs text-muted">{a.updated_at.slice(0, 10)}</td>
                    <td className="py-2 text-right">
                      <button onClick={() => remove(a.id)} className="text-xs text-muted hover:text-critical">✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
