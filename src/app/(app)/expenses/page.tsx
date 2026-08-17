"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, usd } from "@/lib/format";
import { Card, PageHeader, Empty, Field, inputCls, btnCls } from "@/components/ui";
import { CATEGORIES, guessBucket } from "@/lib/finance";

interface Expense {
  id: number;
  date: string;
  amount: number;
  merchant: string;
  category: string;
  bucket: string;
  notes: string | null;
  source: string;
  account_name: string | null;
}

const bucketColors: Record<string, string> = {
  need: "#3987e5",
  want: "#d95926",
  saving: "#199e70",
};

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ date: today, amount: "", merchant: "", category: "Groceries" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Expense[]>("/api/expenses").then(setExpenses).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/expenses", {
        method: "POST",
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      setForm({ ...form, amount: "", merchant: "" });
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function update(id: number, patch: Partial<Expense>) {
    await api(`/api/expenses/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    load();
  }

  async function remove(id: number) {
    await api(`/api/expenses/${id}`, { method: "DELETE" });
    load();
  }

  const shown = useMemo(
    () => (filter === "all" ? expenses : expenses.filter((e) => e.bucket === filter)),
    [expenses, filter]
  );
  const total = shown.reduce((a, e) => a + e.amount, 0);

  return (
    <>
      <PageHeader title="Expenses" sub="Enter spending by hand, or let a connected bank fill this in." />

      <Card title="Add an expense" className="mb-4">
        <form onSubmit={add} className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label="Date">
            <input
              type="date"
              className={inputCls}
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
            />
          </Field>
          <Field label="Merchant">
            <input
              className={inputCls}
              placeholder="Kroger"
              value={form.merchant}
              onChange={(e) => setForm({ ...form, merchant: e.target.value })}
              required
            />
          </Field>
          <Field label="Amount ($)">
            <input
              type="number"
              step="0.01"
              min="0.01"
              className={inputCls}
              placeholder="42.50"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
          </Field>
          <Field label="Category">
            <select
              className={inputCls}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <button className={`${btnCls} w-full`} disabled={busy}>
              Add ({guessBucket(form.category)})
            </button>
          </div>
        </form>
        {error && <p className="mt-2 text-sm text-critical">{error}</p>}
      </Card>

      <Card
        title={`${shown.length} expenses · ${usd(total, 2)}`}
        action={
          <div className="flex gap-1">
            {["all", "need", "want", "saving"].map((b) => (
              <button
                key={b}
                onClick={() => setFilter(b)}
                className={`rounded-md px-2.5 py-1 text-xs ${
                  filter === b ? "bg-raised text-ink font-medium" : "text-muted hover:text-ink"
                }`}
              >
                {b === "all" ? "All" : b === "need" ? "Needs" : b === "want" ? "Wants" : "Savings"}
              </button>
            ))}
          </div>
        }
      >
        {shown.length === 0 ? (
          <Empty>No expenses here yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted">
                  <th className="pb-2 pr-4 font-medium">Date</th>
                  <th className="pb-2 pr-4 font-medium">Merchant</th>
                  <th className="pb-2 pr-4 font-medium">Category</th>
                  <th className="pb-2 pr-4 font-medium">Bucket</th>
                  <th className="pb-2 pr-4 text-right font-medium">Amount</th>
                  <th className="pb-2 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-grid">
                {shown.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 pr-4 text-muted">{e.date}</td>
                    <td className="py-2 pr-4">
                      {e.merchant}
                      {e.source === "plaid" && (
                        <span className="ml-2 rounded bg-raised px-1.5 py-0.5 text-[10px] text-muted">
                          bank
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      <select
                        className="rounded-md bg-raised border border-baseline px-2 py-1 text-xs text-ink2"
                        value={e.category}
                        onChange={(ev) =>
                          update(e.id, {
                            category: ev.target.value,
                            bucket: guessBucket(ev.target.value),
                          })
                        }
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pr-4">
                      <select
                        className="rounded-md border px-2 py-1 text-xs"
                        style={{
                          background: "transparent",
                          borderColor: bucketColors[e.bucket],
                          color: bucketColors[e.bucket],
                        }}
                        value={e.bucket}
                        onChange={(ev) => update(e.id, { bucket: ev.target.value })}
                      >
                        <option value="need">need</option>
                        <option value="want">want</option>
                        <option value="saving">saving</option>
                      </select>
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{usd(e.amount, 2)}</td>
                    <td className="py-2 text-right">
                      <button
                        onClick={() => remove(e.id)}
                        className="text-xs text-muted hover:text-critical"
                        title="Delete"
                      >
                        ✕
                      </button>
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
