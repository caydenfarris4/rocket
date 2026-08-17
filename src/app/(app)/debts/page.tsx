"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { api, usd, usdCompact } from "@/lib/format";
import { Card, PageHeader, Empty, Field, StatTile, inputCls, btnCls, chartTheme } from "@/components/ui";
import type { DebtPayoffResult } from "@/lib/finance";

interface Debt {
  id: number;
  name: string;
  balance: number;
  apr: number;
  min_payment: number;
  kind: string;
}

const KINDS = [
  ["credit_card", "Credit card"],
  ["student_loan", "Student loan"],
  ["auto_loan", "Auto loan"],
  ["mortgage", "Mortgage"],
  ["personal_loan", "Personal loan"],
  ["medical", "Medical"],
  ["other", "Other"],
] as const;

export default function DebtsPage() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [form, setForm] = useState({ name: "", balance: "", apr: "", min_payment: "", kind: "credit_card" });
  const [extra, setExtra] = useState(100);
  const [strategy, setStrategy] = useState<"avalanche" | "snowball">("avalanche");
  const [plan, setPlan] = useState<DebtPayoffResult | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api<Debt[]>("/api/debts").then(setDebts).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (debts.length === 0) {
        setPlan(null);
        return;
      }
      api<DebtPayoffResult>("/api/debt-payoff", {
        method: "POST",
        body: JSON.stringify({ extraMonthly: extra, strategy }),
      })
        .then(setPlan)
        .catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [debts, extra, strategy]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/api/debts", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          balance: Number(form.balance),
          apr: Number(form.apr),
          min_payment: Number(form.min_payment),
          kind: form.kind,
        }),
      });
      setForm({ name: "", balance: "", apr: "", min_payment: "", kind: form.kind });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(id: number) {
    await api(`/api/debts/${id}`, { method: "DELETE" });
    load();
  }

  const totalDebt = debts.reduce((a, d) => a + d.balance, 0);
  const totalMin = debts.reduce((a, d) => a + d.min_payment, 0);

  return (
    <>
      <PageHeader
        title="Debt Payoff"
        sub="Project exactly when you'll be debt-free — and what extra payments buy you."
      />

      <Card title="Add a debt" className="mb-4">
        <form onSubmit={add} className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <Field label="Name">
            <input
              className={inputCls}
              placeholder="Chase Visa"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </Field>
          <Field label="Balance ($)">
            <input type="number" step="0.01" min="0" className={inputCls} value={form.balance}
              onChange={(e) => setForm({ ...form, balance: e.target.value })} required />
          </Field>
          <Field label="APR (%)">
            <input type="number" step="0.01" min="0" className={inputCls} value={form.apr}
              onChange={(e) => setForm({ ...form, apr: e.target.value })} required />
          </Field>
          <Field label="Min payment ($/mo)">
            <input type="number" step="0.01" min="0" className={inputCls} value={form.min_payment}
              onChange={(e) => setForm({ ...form, min_payment: e.target.value })} required />
          </Field>
          <Field label="Type">
            <select className={inputCls} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              {KINDS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <button className={`${btnCls} w-full`}>Add debt</button>
          </div>
        </form>
        {error && <p className="mt-2 text-sm text-critical">{error}</p>}
      </Card>

      {debts.length === 0 ? (
        <Empty>No debts entered. Add each card, loan, and mortgage above to build your payoff plan.</Empty>
      ) : (
        <>
          <Card title={`Your debts · ${usd(totalDebt)} total · ${usd(totalMin)}/mo minimums`} className="mb-4">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-muted">
                    <th className="pb-2 pr-4 font-medium">Debt</th>
                    <th className="pb-2 pr-4 text-right font-medium">Balance</th>
                    <th className="pb-2 pr-4 text-right font-medium">APR</th>
                    <th className="pb-2 pr-4 text-right font-medium">Min/mo</th>
                    <th className="pb-2 pr-4 text-right font-medium">Debt-free</th>
                    <th className="pb-2 pr-4 text-right font-medium">Interest paid</th>
                    <th className="pb-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-grid">
                  {debts.map((d) => {
                    const p = plan?.perDebt.find((x) => x.id === d.id);
                    return (
                      <tr key={d.id}>
                        <td className="py-2 pr-4">{d.name}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{usd(d.balance, 2)}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{d.apr}%</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{usd(d.min_payment, 2)}</td>
                        <td className="py-2 pr-4 text-right text-ink2">{p?.payoffDate ?? "…"}</td>
                        <td className="py-2 pr-4 text-right tabular-nums text-ink2">
                          {p ? usd(p.interestPaid) : "…"}
                        </td>
                        <td className="py-2 text-right">
                          <button onClick={() => remove(d.id)} className="text-xs text-muted hover:text-critical">✕</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Payoff plan">
            <div className="mb-4 flex flex-wrap items-end gap-6">
              <Field label={`Extra payment: ${usd(extra)}/mo (on top of minimums)`}>
                <input
                  type="range"
                  min="0"
                  max="2000"
                  step="25"
                  value={extra}
                  onChange={(e) => setExtra(Number(e.target.value))}
                  className="w-64"
                  style={{ accentColor: "#3987e5" }}
                />
              </Field>
              <div className="flex gap-1 rounded-lg bg-raised p-1">
                {(["avalanche", "snowball"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setStrategy(s)}
                    className={`rounded-md px-3 py-1.5 text-xs ${
                      strategy === s ? "bg-accent text-white font-medium" : "text-muted hover:text-ink"
                    }`}
                    title={s === "avalanche" ? "Highest APR first (least interest)" : "Smallest balance first (quick wins)"}
                  >
                    {s === "avalanche" ? "Avalanche (highest APR)" : "Snowball (smallest first)"}
                  </button>
                ))}
              </div>
            </div>

            {plan && (
              <>
                {plan.warning && <p className="mb-3 text-sm text-warning">⚠ {plan.warning}</p>}
                <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <StatTile label="Debt-free by" value={plan.payoffDate} tone="accent" />
                  <StatTile
                    label="Time to payoff"
                    value={`${Math.floor(plan.months / 12)}y ${plan.months % 12}m`}
                  />
                  <StatTile label="Total interest" value={usd(plan.totalInterest)} tone="critical" />
                  <StatTile label="Total paid" value={usd(plan.totalPaid)} />
                </div>
                <div className="h-64">
                  <ResponsiveContainer>
                    <LineChart data={plan.timeline} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                      <CartesianGrid stroke={chartTheme.grid} vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: chartTheme.axis, fontSize: 12 }}
                        stroke={chartTheme.grid}
                        minTickGap={40}
                      />
                      <YAxis
                        tick={{ fill: chartTheme.axis, fontSize: 12 }}
                        stroke={chartTheme.grid}
                        tickFormatter={(v: number) => usdCompact(v)}
                        width={64}
                      />
                      <Tooltip
                        contentStyle={chartTheme.tooltip}
                        formatter={(v) => [usd(Number(v)), "Remaining debt"]}
                      />
                      <Line
                        type="monotone"
                        dataKey="totalBalance"
                        stroke={chartTheme.series[0]}
                        strokeWidth={2}
                        dot={false}
                        name="Remaining debt"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </Card>
        </>
      )}
    </>
  );
}
