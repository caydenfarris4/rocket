"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { api, usd, usdCompact } from "@/lib/format";
import { Card, PageHeader, Empty, Field, inputCls, btnCls, chartTheme } from "@/components/ui";
import type { ProjectionPoint } from "@/lib/finance";

interface Asset {
  id: number;
  name: string;
  type: string;
  value: number;
  annual_growth_pct: number;
  monthly_contribution: number;
  employer_match_monthly: number;
}

interface Income {
  id: number;
  name: string;
  amount: number;
  frequency: string;
  type: string;
}

const ASSET_TYPES = [
  ["investment", "Investment / brokerage"],
  ["retirement_401k", "401(k) / retirement"],
  ["house", "House / real estate"],
  ["cash", "Cash / HYSA"],
  ["other", "Other"],
] as const;

const INCOME_TYPES = [
  ["salary", "Salary"],
  ["side_hustle", "Side hustle"],
  ["passive", "Passive"],
  ["bonus", "Bonus"],
  ["other", "Other"],
] as const;

const FREQS = [
  ["monthly", "per month"],
  ["biweekly", "every 2 weeks"],
  ["weekly", "per week"],
  ["annual", "per year"],
  ["one_time", "one-time"],
] as const;

const defaultGrowth: Record<string, number> = {
  investment: 7,
  retirement_401k: 7,
  house: 3.5,
  cash: 4,
  other: 0,
};

export default function ProjectionsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [years, setYears] = useState(30);
  const [extraSavings, setExtraSavings] = useState(0);
  const [proj, setProj] = useState<{ points: ProjectionPoint[]; finalTotal: number; monthlyIncome: number } | null>(null);
  const [error, setError] = useState("");
  const [assetForm, setAssetForm] = useState({
    name: "", type: "investment", value: "", annual_growth_pct: "7", monthly_contribution: "0", employer_match_monthly: "0",
  });
  const [incomeForm, setIncomeForm] = useState({ name: "", amount: "", frequency: "monthly", type: "salary" });

  const load = useCallback(() => {
    api<Asset[]>("/api/assets").then(setAssets).catch((e) => setError(e.message));
    api<Income[]>("/api/income").then(setIncome).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      api<{ points: ProjectionPoint[]; finalTotal: number; monthlyIncome: number }>("/api/projection", {
        method: "POST",
        body: JSON.stringify({ years, extraMonthlySavings: extraSavings }),
      })
        .then(setProj)
        .catch(() => setProj(null));
    }, 250);
    return () => clearTimeout(t);
  }, [assets, years, extraSavings]);

  async function addAsset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/api/assets", {
        method: "POST",
        body: JSON.stringify({
          name: assetForm.name,
          type: assetForm.type,
          value: Number(assetForm.value),
          annual_growth_pct: Number(assetForm.annual_growth_pct),
          monthly_contribution: Number(assetForm.monthly_contribution),
          employer_match_monthly: Number(assetForm.employer_match_monthly),
        }),
      });
      setAssetForm({ ...assetForm, name: "", value: "" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function addIncome(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/api/income", {
        method: "POST",
        body: JSON.stringify({ ...incomeForm, amount: Number(incomeForm.amount) }),
      });
      setIncomeForm({ ...incomeForm, name: "", amount: "" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function removeAsset(id: number) {
    await api(`/api/assets/${id}`, { method: "DELETE" });
    load();
  }
  async function removeIncome(id: number) {
    await api(`/api/income/${id}`, { method: "DELETE" });
    load();
  }

  // Stacked series: biggest assets get fixed palette slots; beyond 7, fold into "Other".
  const { chartData, seriesKeys } = useMemo(() => {
    if (!proj) return { chartData: [], seriesKeys: [] as string[] };
    const last = proj.points[proj.points.length - 1] ?? { year: 0, total: 0 };
    const keys = Object.keys(last)
      .filter((k) => k !== "year" && k !== "total")
      .sort((a, b) => Number(last[b]) - Number(last[a]));
    const kept = keys.slice(0, 7);
    const folded = keys.slice(7);
    const data = proj.points.map((p) => {
      const row: Record<string, number> = { year: p.year, total: p.total };
      for (const k of kept) row[k] = Number(p[k] ?? 0);
      if (folded.length) row["Other"] = folded.reduce((s, k) => s + Number(p[k] ?? 0), 0);
      return row;
    });
    return { chartData: data, seriesKeys: folded.length ? [...kept, "Other"] : kept };
  }, [proj]);

  return (
    <>
      <PageHeader
        title="Wealth Projection"
        sub="Everything you own, grown forward — investments, 401(k), house, and extra income."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Add an asset or investment">
          <form onSubmit={addAsset} className="grid grid-cols-2 gap-3">
            <Field label="Name">
              <input className={inputCls} placeholder="Roth IRA" value={assetForm.name}
                onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} required />
            </Field>
            <Field label="Type">
              <select
                className={inputCls}
                value={assetForm.type}
                onChange={(e) =>
                  setAssetForm({
                    ...assetForm,
                    type: e.target.value,
                    annual_growth_pct: String(defaultGrowth[e.target.value] ?? 0),
                  })
                }
              >
                {ASSET_TYPES.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </Field>
            <Field label="Current value ($)">
              <input type="number" step="0.01" min="0" className={inputCls} value={assetForm.value}
                onChange={(e) => setAssetForm({ ...assetForm, value: e.target.value })} required />
            </Field>
            <Field label="Growth (%/yr)">
              <input type="number" step="0.1" className={inputCls} value={assetForm.annual_growth_pct}
                onChange={(e) => setAssetForm({ ...assetForm, annual_growth_pct: e.target.value })} />
            </Field>
            <Field label="Your contribution ($/mo)">
              <input type="number" step="0.01" min="0" className={inputCls} value={assetForm.monthly_contribution}
                onChange={(e) => setAssetForm({ ...assetForm, monthly_contribution: e.target.value })} />
            </Field>
            <Field label="Employer match ($/mo)">
              <input type="number" step="0.01" min="0" className={inputCls} value={assetForm.employer_match_monthly}
                onChange={(e) => setAssetForm({ ...assetForm, employer_match_monthly: e.target.value })} />
            </Field>
            <div className="col-span-2">
              <button className={`${btnCls} w-full`}>Add asset</button>
            </div>
          </form>
        </Card>

        <Card title="Add an income stream">
          <form onSubmit={addIncome} className="grid grid-cols-2 gap-3">
            <Field label="Name">
              <input className={inputCls} placeholder="Day job" value={incomeForm.name}
                onChange={(e) => setIncomeForm({ ...incomeForm, name: e.target.value })} required />
            </Field>
            <Field label="Type">
              <select className={inputCls} value={incomeForm.type}
                onChange={(e) => setIncomeForm({ ...incomeForm, type: e.target.value })}>
                {INCOME_TYPES.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </Field>
            <Field label="Amount ($)">
              <input type="number" step="0.01" min="0" className={inputCls} value={incomeForm.amount}
                onChange={(e) => setIncomeForm({ ...incomeForm, amount: e.target.value })} required />
            </Field>
            <Field label="Frequency">
              <select className={inputCls} value={incomeForm.frequency}
                onChange={(e) => setIncomeForm({ ...incomeForm, frequency: e.target.value })}>
                {FREQS.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </Field>
            <div className="col-span-2">
              <button className={`${btnCls} w-full`}>Add income</button>
            </div>
          </form>
          {income.length > 0 && (
            <ul className="mt-4 divide-y divide-grid">
              {income.map((i) => (
                <li key={i.id} className="flex items-center justify-between py-2 text-sm">
                  <span>
                    {i.name}
                    <span className="ml-2 text-xs text-muted">
                      {i.type.replace("_", " ")} · {usd(i.amount)} {FREQS.find(([v]) => v === i.frequency)?.[1]}
                    </span>
                  </span>
                  <button onClick={() => removeIncome(i.id)} className="text-xs text-muted hover:text-critical">✕</button>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="mt-2 text-sm text-critical">{error}</p>}
        </Card>
      </div>

      {assets.length > 0 && (
        <Card title="Your assets" className="mt-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted">
                  <th className="pb-2 pr-4 font-medium">Asset</th>
                  <th className="pb-2 pr-4 font-medium">Type</th>
                  <th className="pb-2 pr-4 text-right font-medium">Value</th>
                  <th className="pb-2 pr-4 text-right font-medium">Growth</th>
                  <th className="pb-2 pr-4 text-right font-medium">Contrib/mo</th>
                  <th className="pb-2 pr-4 text-right font-medium">Match/mo</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-grid">
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-4">{a.name}</td>
                    <td className="py-2 pr-4 text-muted">
                      {ASSET_TYPES.find(([v]) => v === a.type)?.[1] ?? a.type}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{usd(a.value)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{a.annual_growth_pct}%</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{usd(a.monthly_contribution)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{usd(a.employer_match_monthly)}</td>
                    <td className="py-2 text-right">
                      <button onClick={() => removeAsset(a.id)} className="text-xs text-muted hover:text-critical">✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card title="Projected growth" className="mt-4">
        {assets.length === 0 && extraSavings === 0 ? (
          <Empty>Add your investments, 401(k), and house above to project your net worth forward.</Empty>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-end gap-6">
              <Field label={`Horizon: ${years} years`}>
                <input type="range" min="5" max="50" step="5" value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  className="w-56" style={{ accentColor: "#3987e5" }} />
              </Field>
              <Field label={`Extra monthly savings from new income: ${usd(extraSavings)}/mo`}>
                <input type="range" min="0" max="3000" step="50" value={extraSavings}
                  onChange={(e) => setExtraSavings(Number(e.target.value))}
                  className="w-56" style={{ accentColor: "#199e70" }} />
              </Field>
              {proj && (
                <div className="ml-auto text-right">
                  <div className="text-xs uppercase tracking-wide text-muted">Projected in {years}y</div>
                  <div className="text-3xl font-semibold text-accent">{usdCompact(proj.finalTotal)}</div>
                </div>
              )}
            </div>
            {proj && chartData.length > 0 && (
              <div className="h-80">
                <ResponsiveContainer>
                  <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                    <CartesianGrid stroke={chartTheme.grid} vertical={false} />
                    <XAxis dataKey="year" tick={{ fill: chartTheme.axis, fontSize: 12 }}
                      stroke={chartTheme.grid} tickFormatter={(v: number) => `${v}y`} />
                    <YAxis tick={{ fill: chartTheme.axis, fontSize: 12 }} stroke={chartTheme.grid}
                      tickFormatter={(v: number) => usdCompact(v)} width={72} />
                    <Tooltip
                      contentStyle={chartTheme.tooltip}
                      labelFormatter={(v) => `Year ${v}`}
                      formatter={(v, name) => [usd(Number(v)), name]}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, color: "#c3c2b7" }} />
                    {seriesKeys.map((k, i) => (
                      <Area
                        key={k}
                        type="monotone"
                        dataKey={k}
                        stackId="wealth"
                        stroke={chartTheme.series[i % chartTheme.series.length]}
                        fill={chartTheme.series[i % chartTheme.series.length]}
                        fillOpacity={0.3}
                        strokeWidth={2}
                      />
                    ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
            {proj && (
              <p className="mt-3 text-xs text-muted">
                Assumes each asset grows at its own rate with monthly contributions (401(k) includes your
                employer match). Extra savings grow at 7%/yr. Income streams total{" "}
                {usd(proj.monthlyIncome)}/mo — anything you don&apos;t spend can become the green slider.
              </p>
            )}
          </>
        )}
      </Card>
    </>
  );
}
