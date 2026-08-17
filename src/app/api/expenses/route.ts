import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { makeCollectionRoute } from "@/lib/crud";
import { expenseSpec } from "@/lib/specs";
import { guessBucket } from "@/lib/finance";

const base = makeCollectionRoute("expenses", expenseSpec, "date DESC, id DESC");

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  const db = await getDb();
  const { results } = await db
    .prepare(
      `SELECT e.*, a.name AS account_name FROM expenses e
       LEFT JOIN accounts a ON a.id = e.account_id
       ORDER BY e.date DESC, e.id DESC LIMIT 1000`
    )
    .all();
  return NextResponse.json(results);
}

export async function POST(req: NextRequest) {
  // default the bucket from the category when not provided
  const body = await req.json().catch(() => ({}));
  if (!body.bucket && body.category) body.bucket = guessBucket(body.category);
  const proxied = new NextRequest(req.url, {
    method: "POST",
    headers: req.headers,
    body: JSON.stringify(body),
  });
  return base.POST(proxied);
}
