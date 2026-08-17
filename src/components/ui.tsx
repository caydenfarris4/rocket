"use client";

import { ReactNode } from "react";
import { usd } from "@/lib/format";

export const inputCls =
  "w-full rounded-lg bg-raised border border-baseline px-3 py-2 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-accent";

export const btnCls =
  "rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed";

export const btnGhostCls =
  "rounded-lg border border-baseline px-4 py-2 text-sm font-medium text-ink2 hover:bg-raised";

export function Card({
  title,
  children,
  className = "",
  action,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section
      className={`rounded-xl bg-surface border hairline p-5 ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between">
          {title && <h2 className="text-sm font-semibold text-ink2 uppercase tracking-wide">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatTile({
  label,
  value,
  sub,
  tone = "ink",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "ink" | "good" | "critical" | "accent";
}) {
  const toneCls = { ink: "text-ink", good: "text-good", critical: "text-critical", accent: "text-accent" }[tone];
  return (
    <div className="rounded-xl bg-surface border hairline p-5">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-1 text-3xl font-semibold ${toneCls}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-ink">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-baseline p-8 text-center text-sm text-muted">
      {children}
    </div>
  );
}

export function Money({ n, digits = 2 }: { n: number; digits?: number }) {
  return <span className="tabular-nums">{usd(n, digits)}</span>;
}

// Recharts theme bits (dark surface)
export const chartTheme = {
  grid: "#2c2c2a",
  axis: "#898781",
  tooltip: {
    backgroundColor: "#222220",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "8px",
    color: "#ffffff",
    fontSize: "12px",
  } as const,
  // categorical slots, dark-surface steps, fixed order — never cycled
  series: ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#008300", "#9085e9", "#e66767"],
};
