"use client";

import { useMemo, useState } from "react";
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
import { usd, usdCompact } from "@/lib/format";
import { Card, PageHeader, Field, StatTile, inputCls, chartTheme } from "@/components/ui";
import { compoundInterest } from "@/lib/finance";

export default function CalculatorPage() {
  const [principal, setPrincipal] = useState(10000);
  const [monthly, setMonthly] = useState(500);
  const [rate, setRate] = useState(7);
  const [years, setYears] = useState(30);
  const [compounds, setCompounds] = useState(12);

  const points = useMemo(
    () => compoundInterest(principal, monthly, rate, years, compounds),
    [principal, monthly, rate, years, compounds]
  );
  const final = points[points.length - 1];

  return (
    <>
      <PageHeader
        title="Compound Interest"
        sub="See what consistent investing turns into over time."
      />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          <Field label="Starting amount ($)">
            <input type="number" min="0" className={inputCls} value={principal}
              onChange={(e) => setPrincipal(Number(e.target.value) || 0)} />
          </Field>
          <Field label="Monthly contribution ($)">
            <input type="number" min="0" className={inputCls} value={monthly}
              onChange={(e) => setMonthly(Number(e.target.value) || 0)} />
          </Field>
          <Field label="Annual return (%)">
            <input type="number" min="0" step="0.1" className={inputCls} value={rate}
              onChange={(e) => setRate(Number(e.target.value) || 0)} />
          </Field>
          <Field label="Years">
            <input type="number" min="1" max="60" className={inputCls} value={years}
              onChange={(e) => setYears(Math.min(60, Math.max(1, Number(e.target.value) || 1)))} />
          </Field>
          <Field label="Compounding">
            <select className={inputCls} value={compounds} onChange={(e) => setCompounds(Number(e.target.value))}>
              <option value={12}>Monthly</option>
              <option value={4}>Quarterly</option>
              <option value={1}>Annually</option>
              <option value={365}>Daily</option>
            </select>
          </Field>
        </div>
      </Card>

      <div className="mb-4 grid grid-cols-3 gap-4">
        <StatTile label={`Value in ${years} years`} value={usdCompact(final.balance)} tone="accent" />
        <StatTile label="You contributed" value={usdCompact(final.contributed)} />
        <StatTile label="Growth (interest earned)" value={usdCompact(final.interest)} tone="good" />
      </div>

      <Card title="Growth over time">
        <div className="h-80">
          <ResponsiveContainer>
            <AreaChart data={points} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
              <CartesianGrid stroke={chartTheme.grid} vertical={false} />
              <XAxis
                dataKey="year"
                tick={{ fill: chartTheme.axis, fontSize: 12 }}
                stroke={chartTheme.grid}
                tickFormatter={(v: number) => `${v}y`}
              />
              <YAxis
                tick={{ fill: chartTheme.axis, fontSize: 12 }}
                stroke={chartTheme.grid}
                tickFormatter={(v: number) => usdCompact(v)}
                width={70}
              />
              <Tooltip
                contentStyle={chartTheme.tooltip}
                labelFormatter={(v) => `Year ${v}`}
                formatter={(v, name) => [usd(Number(v)), name]}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: "#c3c2b7" }} />
              <Area
                type="monotone"
                dataKey="contributed"
                name="Contributed"
                stroke={chartTheme.series[1]}
                fill={chartTheme.series[1]}
                fillOpacity={0.25}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="balance"
                name="Total value"
                stroke={chartTheme.series[0]}
                fill={chartTheme.series[0]}
                fillOpacity={0.2}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-xs text-muted">
          At {rate}% annually, your money roughly doubles every {rate > 0 ? Math.round(72 / rate) : "∞"} years
          (rule of 72). Interest earned overtakes your own contributions in year{" "}
          {points.find((p) => p.interest > p.contributed)?.year ?? `${years}+`}.
        </p>
      </Card>
    </>
  );
}
