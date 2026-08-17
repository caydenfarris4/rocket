import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { makeCollectionRoute } from "@/lib/crud";
import { budgetSpec } from "@/lib/specs";

const base = makeCollectionRoute("budgets", budgetSpec, "is_active DESC, id DESC");

// GET returns budgets plus actual monthly spending by bucket & category so the
// budget page can compare any scenario ("test budget") against real behavior.
export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  const db = await getDb();
  const budgets = (await db.prepare("SELECT * FROM budgets ORDER BY is_active DESC, id DESC").all())
    .results;
  const actualByBucket = (
    await db
      .prepare(
        `SELECT bucket, ROUND(SUM(amount) / 3.0, 2) AS monthly_avg
         FROM expenses WHERE date >= date('now', '-90 days') GROUP BY bucket`
      )
      .all()
  ).results;
  const actualByCategory = (
    await db
      .prepare(
        `SELECT category, bucket, ROUND(SUM(amount) / 3.0, 2) AS monthly_avg
         FROM expenses WHERE date >= date('now', '-90 days')
         GROUP BY category, bucket ORDER BY monthly_avg DESC`
      )
      .all()
  ).results;
  const thisMonth = (
    await db
      .prepare(
        `SELECT bucket, ROUND(SUM(amount), 2) AS total
         FROM expenses WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now')
         GROUP BY bucket`
      )
      .all()
  ).results;
  return NextResponse.json({ budgets, actualByBucket, actualByCategory, thisMonth });
}

export async function POST(req: NextRequest) {
  const res = await base.POST(req);
  await ensureSingleActive();
  return res;
}

async function ensureSingleActive() {
  const db = await getDb();
  const active = (
    await db.prepare("SELECT id FROM budgets WHERE is_active = 1 ORDER BY id DESC").all<{ id: number }>()
  ).results;
  if (active.length > 1) {
    await db.prepare("UPDATE budgets SET is_active = 0 WHERE id != ?").bind(active[0].id).run();
  }
}
