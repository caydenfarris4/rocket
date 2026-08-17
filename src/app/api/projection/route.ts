import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { wealthProjection, AssetInput } from "@/lib/finance";
import { monthlyAmount } from "@/lib/specs";

export async function POST(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const years = Math.min(60, Math.max(1, Number(body.years) || 30));
  const extraMonthlySavings = Math.max(0, Number(body.extraMonthlySavings) || 0);
  const db = await getDb();
  const assets = (
    await db
      .prepare(
        "SELECT id, name, type, value, annual_growth_pct, monthly_contribution, employer_match_monthly FROM assets"
      )
      .all<AssetInput>()
  ).results;
  const income = (
    await db.prepare("SELECT amount, frequency FROM income_streams").all<{
      amount: number;
      frequency: string;
    }>()
  ).results;
  const monthlyIncome = income.reduce((s, i) => s + monthlyAmount(i.amount, i.frequency), 0);
  const result = wealthProjection(assets, years, extraMonthlySavings);
  return NextResponse.json({
    ...result,
    assets: assets.map((a) => ({ id: a.id, name: a.name, type: a.type })),
    monthlyIncome: Math.round(monthlyIncome * 100) / 100,
  });
}
