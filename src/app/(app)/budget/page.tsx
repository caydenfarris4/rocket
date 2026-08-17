"use client";

import { useCallback, useEffect, useState } from "react";
import { api, usd } from "@/lib/format";
import { Card, PageHeader, Empty, Field, inputCls, btnCls, btnGhostCls } from "@/components/ui";

interface Budget {
  id: number;
  name: string;
  is_active: number;
  monthly_income: number;
  needs_pct: number;
  wants_pct: number;
  savings_pct: number;
}

interface BudgetData {
  budgets: Budget[];
  actualByBucket: { bucket: string; monthly_avg: number }[];
  actualByCategory: { category: string; bucket: string; monthly_avg: number }[];
  thisMonth: { bucket: string; total: number }[];
}

const bucketMeta = [
  { key: "need", label: "Needs", color: "#3987e5", pctKey: "needs_pct" as const },
  { key: "want", label: "Wants", color: "#d95926", pctKey: "wants_pct" as const },
  { key: "saving", label: "Savings", color: "#199e70", pctKey: "savings_pct" as const },
];

export default function BudgetPage() {
  const [data, setData] = useState<BudgetData | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", monthly_income: "", needs: 50, wants: 30, savings: 20 });
  const [selected, setSelected] = useState<number | null>(null);

  const load = useCallback(() => {
    api<BudgetData>("/api/budgets")
      .then((d) => {
        setData(d);
        setSelected((cur) => cur ?? d.budgets.find((b) => b.is_active)?.id ?? d.budgets[0]?.id ?? null);
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const b = await api<Budget>("/api/budgets", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          monthly_income: Number(form.monthly_income),
          needs_pct: form.needs,
          wants_pct: form.wants,
          savings_pct: form.savings,
          is_active: 0,
        }),
      });
      setForm({ name: "", monthly_income: form.monthly_income, needs: 50, wants: 30, savings: 20 });
      setSelected(b.id);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function makeActive(id: number) {
    await api(`/api/budgets/${id}`, { method: "PATCH", body: JSON.stringify({ is_active: 1 }) });
    load();
  }

  async function remove(id: number) {
    await api(`/api/budgets/${id}`, { method: "DELETE" });
    if (selected === id) setSelected(null);
    load();
  }

  if (error && !data) return <p className="text-critical">{error}</p>;
  if (!data) return <p className="text-muted">Loading…</p>;

  const actualMap = Object.fromEntries(data.actualByBucket.map((r) => [r.bucket, r.monthly_avg]));
  const totalActual = data.actualByBucket.reduce((a, r) => a + r.monthly_avg, 0);
  const budget = data.budgets.find((b) => b.id === selected) ?? null;
  const pctSum = form.needs + form.wants + form.savings;

  return (
    <>
      <PageHeader
        title="Budget Lab"
        sub="Build budget scenarios and test them against how you actually spend."
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <Card title="New scenario" className="lg:col-span-2">
          <form onSubmit={create} className="space-y-3">
            <Field label="Name">
              <input
                className={inputCls}
                placeholder="Aggressive savings"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </Field>
            <Field label="Monthly take-home income ($)">
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputCls}
                placeholder="5000"
                value={form.monthly_income}
                onChange={(e) => setForm({ ...form, monthly_income: e.target.value })}
                required
              />
            </Field>
            {(
              [
                ["needs", "Needs %", "#3987e5"],
                ["wants", "Wants %", "#d95926"],
                ["savings", "Savings %", "#199e70"],
              ] as const
            ).map(([key, label, color]) => (
              <Field key={key} label={`${label}: ${form[key]}%`}>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                  className="w-full"
                  style={{ accentColor: color }}
                />
              </Field>
            ))}
            <p className={`text-xs ${pctSum === 100 ? "text-muted" : "text-warning"}`}>
              {pctSum === 100 ? "Adds up to 100% ✓" : `⚠ Adds up to ${pctSum}% — classic split is 50/30/20`}
            </p>
            <button className={`${btnCls} w-full`}>Create scenario</button>
            {error && <p className="text-sm text-critical">{error}</p>}
          </form>
        </Card>

        <Card title="Scenarios" className="lg:col-span-3">
          {data.budgets.length === 0 ? (
            <Empty>No scenarios yet — create your first on the left. Try the 50/30/20 default.</Empty>
          ) : (
            <ul className="space-y-2">
              {data.budgets.map((b) => (
                <li
                  key={b.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 ${
                    selected === b.id ? "border-accent bg-raised" : "border-baseline hover:bg-raised"
                  }`}
                  onClick={() => setSelected(b.id)}
                >
                  <div>
                    <div className="text-sm font-medium">
                      {b.name}
                      {b.is_active === 1 && (
                        <span className="ml-2 rounded bg-good/20 px-1.5 py-0.5 text-[10px] text-good">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted">
                      {usd(b.monthly_income)}/mo · {b.needs_pct}/{b.wants_pct}/{b.savings_pct}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {b.is_active !== 1 && (
                      <button
                        className={`${btnGhostCls} !px-2.5 !py-1 text-xs`}
                        onClick={(e) => {
                          e.stopPropagation();
                          makeActive(b.id);
                        }}
                      >
                        Set active
                      </button>
                    )}
                    <button
                      className="text-xs text-muted hover:text-critical"
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(b.id);
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {budget && (
        <Card
          title={`Testing “${budget.name}” against your real spending (90-day monthly average)`}
          className="mt-4"
        >
          {totalActual === 0 ? (
            <Empty>Add expenses (or sync a bank) to see how this scenario holds up.</Empty>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-muted">
                      <th className="pb-2 pr-4 font-medium">Bucket</th>
                      <th className="pb-2 pr-4 text-right font-medium">Budgeted</th>
                      <th className="pb-2 pr-4 text-right font-medium">Actual avg</th>
                      <th className="pb-2 pr-4 text-right font-medium">Difference</th>
                      <th className="pb-2 font-medium">Verdict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-grid">
                    {bucketMeta.map((m) => {
                      const target = (budget.monthly_income * budget[m.pctKey]) / 100;
                      const actual = actualMap[m.key] ?? 0;
                      const diff = target - actual;
                      const ok = diff >= 0;
                      return (
                        <tr key={m.key}>
                          <td className="py-2 pr-4">
                            <span
                              className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle"
                              style={{ background: m.color }}
                            />
                            {m.label} ({budget[m.pctKey]}%)
                          </td>
                          <td className="py-2 pr-4 text-right tabular-nums">{usd(target)}</td>
                          <td className="py-2 pr-4 text-right tabular-nums">{usd(actual)}</td>
                          <td
                            className={`py-2 pr-4 text-right tabular-nums ${ok ? "text-good" : "text-critical"}`}
                          >
                            {ok ? "+" : "−"}
                            {usd(Math.abs(diff))}
                          </td>
                          <td className="py-2 text-xs">
                            {ok ? (
                              <span className="text-good">✓ fits — {usd(diff)} of room</span>
                            ) : (
                              <span className="text-critical">
                                ✗ you overspend this bucket by {usd(-diff)}/mo
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="font-medium">
                      <td className="py-2 pr-4">Total</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{usd(budget.monthly_income)}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{usd(totalActual)}</td>
                      <td
                        className={`py-2 pr-4 text-right tabular-nums ${
                          budget.monthly_income - totalActual >= 0 ? "text-good" : "text-critical"
                        }`}
                      >
                        {usd(budget.monthly_income - totalActual)}
                      </td>
                      <td className="py-2 text-xs text-muted">
                        {budget.monthly_income - totalActual >= 0
                          ? "surplus each month"
                          : "spending exceeds this income"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <h3 className="mt-6 mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Where the money actually goes (monthly average)
              </h3>
              <ul className="space-y-1.5">
                {data.actualByCategory.slice(0, 10).map((c) => {
                  const max = data.actualByCategory[0]?.monthly_avg || 1;
                  const color = bucketMeta.find((m) => m.key === c.bucket)?.color ?? "#898781";
                  return (
                    <li key={`${c.category}-${c.bucket}`} className="flex items-center gap-3 text-sm">
                      <span className="w-32 shrink-0 text-ink2">{c.category}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${(c.monthly_avg / max) * 100}%`, background: color }}
                        />
                      </div>
                      <span className="w-20 text-right tabular-nums text-muted">{usd(c.monthly_avg)}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Card>
      )}
    </>
  );
}
