"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { api, usd, usdCompact } from "@/lib/format";
import { Card, StatTile, PageHeader, Empty, chartTheme } from "@/components/ui";

interface Summary {
  netWorth: number;
  accountTotal: number;
  assetTotal: number;
  debtTotal: number;
  monthlyIncome: number;
  spendThisMonth: { bucket: string; total: number }[];
  spendTrend: { month: string; total: number }[];
  topCategories: { category: string; total: number }[];
  recentExpenses: { id: number; date: string; merchant: string; amount: number; category: string }[];
  activeBudget: {
    name: string;
    monthly_income: number;
    needs_pct: number;
    wants_pct: number;
    savings_pct: number;
  } | null;
}

const bucketMeta: Record<string, { label: string; color: string }> = {
  need: { label: "Needs", color: "#3987e5" },
  want: { label: "Wants", color: "#d95926" },
  saving: { label: "Savings", color: "#199e70" },
};

export default function Dashboard() {
  const [s, setS] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Summary>("/api/summary").then(setS).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-critical">{error}</p>;
  if (!s) return <p className="text-muted">Loading…</p>;

  const spendMap = Object.fromEntries(s.spendThisMonth.map((r) => [r.bucket, r.total]));
  const totalSpendMonth = s.spendThisMonth.reduce((a, r) => a + r.total, 0);
  const budgetIncome = s.activeBudget?.monthly_income || s.monthlyIncome;

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub="Your whole financial picture, in one private place."
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Net worth"
          value={usdCompact(s.netWorth)}
          sub="accounts + assets − debts"
          tone={s.netWorth >= 0 ? "ink" : "critical"}
        />
        <StatTile label="Assets & investments" value={usdCompact(s.assetTotal + s.accountTotal)} tone="accent" />
        <StatTile label="Total debt" value={usdCompact(s.debtTotal)} tone={s.debtTotal > 0 ? "critical" : "good"} />
        <StatTile label="Monthly income" value={usd(s.monthlyIncome)} sub="from income streams" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Spending — last 6 months">
          {s.spendTrend.length === 0 ? (
            <Empty>
              No expenses yet. <Link className="text-accent" href="/expenses">Add some</Link> or{" "}
              <Link className="text-accent" href="/accounts">connect a bank</Link>.
            </Empty>
          ) : (
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={s.spendTrend} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                  <CartesianGrid stroke={chartTheme.grid} vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: chartTheme.axis, fontSize: 12 }} stroke={chartTheme.grid} />
                  <YAxis
                    tick={{ fill: chartTheme.axis, fontSize: 12 }}
                    stroke={chartTheme.grid}
                    tickFormatter={(v: number) => usdCompact(v)}
                    width={60}
                  />
                  <Tooltip
                    contentStyle={chartTheme.tooltip}
                    formatter={(v) => [usd(Number(v), 2), "Spent"]}
                    cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  />
                  <Bar dataKey="total" fill={chartTheme.series[0]} radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title={`This month — needs / wants / savings (${usd(totalSpendMonth)} spent)`}>
          {budgetIncome === 0 ? (
            <Empty>
              Set your income in <Link className="text-accent" href="/budget">Budget Lab</Link> or add{" "}
              <Link className="text-accent" href="/projections">income streams</Link> to see budget
              progress.
            </Empty>
          ) : (
            <div className="space-y-4">
              {(["need", "want", "saving"] as const).map((bucket) => {
                const pct =
                  bucket === "need"
                    ? s.activeBudget?.needs_pct ?? 50
                    : bucket === "want"
                      ? s.activeBudget?.wants_pct ?? 30
                      : s.activeBudget?.savings_pct ?? 20;
                const target = (budgetIncome * pct) / 100;
                const actual = spendMap[bucket] ?? 0;
                const frac = target > 0 ? Math.min(1.5, actual / target) : 0;
                const over = actual > target;
                return (
                  <div key={bucket}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-ink2">
                        <span
                          className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle"
                          style={{ background: bucketMeta[bucket].color }}
                        />
                        {bucketMeta[bucket].label}
                      </span>
                      <span className={`tabular-nums ${over ? "text-critical" : "text-muted"}`}>
                        {usd(actual)} / {usd(target)} {over && "⚠ over"}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-raised">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, frac * 100)}%`,
                          background: over ? "#d03b3b" : bucketMeta[bucket].color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              <p className="text-xs text-muted">
                Targets from {s.activeBudget ? `your active budget “${s.activeBudget.name}”` : "the 50/30/20 rule"} on{" "}
                {usd(budgetIncome)}/mo income.
              </p>
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Top categories — last 30 days">
          {s.topCategories.length === 0 ? (
            <Empty>Nothing yet.</Empty>
          ) : (
            <ul className="space-y-2">
              {s.topCategories.map((c) => {
                const max = s.topCategories[0].total || 1;
                return (
                  <li key={c.category} className="flex items-center gap-3 text-sm">
                    <span className="w-32 shrink-0 text-ink2">{c.category}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${(c.total / max) * 100}%` }}
                      />
                    </div>
                    <span className="w-20 text-right tabular-nums text-muted">{usd(c.total)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title="Recent expenses"
          action={<Link href="/expenses" className="text-xs text-accent">View all →</Link>}
        >
          {s.recentExpenses.length === 0 ? (
            <Empty>Nothing yet.</Empty>
          ) : (
            <ul className="divide-y divide-grid">
              {s.recentExpenses.map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <div className="text-ink">{e.merchant}</div>
                    <div className="text-xs text-muted">
                      {e.date} · {e.category}
                    </div>
                  </div>
                  <span className="tabular-nums text-ink2">{usd(e.amount, 2)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
