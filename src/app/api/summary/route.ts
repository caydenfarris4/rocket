import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { monthlyAmount } from "@/lib/specs";

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  const db = await getDb();

  const accounts = (await db.prepare("SELECT * FROM accounts ORDER BY balance DESC").all<{
    type: string;
    balance: number;
  }>()).results;
  const assets = (await db.prepare("SELECT * FROM assets").all<{ value: number }>()).results;
  const debts = (await db.prepare("SELECT * FROM debts").all<{ balance: number }>()).results;
  const income = (await db.prepare("SELECT * FROM income_streams").all<{
    amount: number;
    frequency: string;
  }>()).results;

  const accountTotal = accounts.reduce(
    (s, a) => s + (a.type === "credit" || a.type === "loan" ? -a.balance : a.balance),
    0
  );
  const assetTotal = assets.reduce((s, a) => s + a.value, 0);
  const debtTotal = debts.reduce((s, d) => s + d.balance, 0);
  const monthlyIncome = income.reduce((s, i) => s + monthlyAmount(i.amount, i.frequency), 0);

  const spendThisMonth = (
    await db
      .prepare(
        `SELECT bucket, ROUND(SUM(amount), 2) AS total FROM expenses
         WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now') GROUP BY bucket`
      )
      .all()
  ).results;
  const spendTrend = (
    await db
      .prepare(
        `SELECT strftime('%Y-%m', date) AS month, ROUND(SUM(amount), 2) AS total
         FROM expenses WHERE date >= date('now', '-6 months')
         GROUP BY month ORDER BY month`
      )
      .all()
  ).results;
  const topCategories = (
    await db
      .prepare(
        `SELECT category, ROUND(SUM(amount), 2) AS total FROM expenses
         WHERE date >= date('now', '-30 days') GROUP BY category
         ORDER BY total DESC LIMIT 6`
      )
      .all()
  ).results;
  const recentExpenses = (
    await db.prepare("SELECT * FROM expenses ORDER BY date DESC, id DESC LIMIT 8").all()
  ).results;
  const activeBudget =
    (await db.prepare("SELECT * FROM budgets WHERE is_active = 1").first()) ?? null;

  return NextResponse.json({
    netWorth: Math.round((accountTotal + assetTotal - debtTotal) * 100) / 100,
    accountTotal: Math.round(accountTotal * 100) / 100,
    assetTotal: Math.round(assetTotal * 100) / 100,
    debtTotal: Math.round(debtTotal * 100) / 100,
    monthlyIncome: Math.round(monthlyIncome * 100) / 100,
    counts: { accounts: accounts.length, debts: debts.length, assets: assets.length },
    spendThisMonth,
    spendTrend,
    topCategories,
    recentExpenses,
    activeBudget,
  });
}
