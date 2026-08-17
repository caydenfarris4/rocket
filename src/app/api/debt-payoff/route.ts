import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { debtPayoff, DebtInput } from "@/lib/finance";

export async function POST(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const extraMonthly = Math.max(0, Number(body.extraMonthly) || 0);
  const strategy = body.strategy === "snowball" ? "snowball" : "avalanche";
  const db = await getDb();
  const debts = (
    await db.prepare("SELECT id, name, balance, apr, min_payment FROM debts").all<DebtInput>()
  ).results;
  if (debts.length === 0) {
    return NextResponse.json({ error: "No debts entered yet" }, { status: 400 });
  }
  return NextResponse.json(debtPayoff(debts, extraMonthly, strategy));
}
