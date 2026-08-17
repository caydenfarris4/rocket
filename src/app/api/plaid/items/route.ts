import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { plaidConfigured } from "@/lib/plaid";

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  const db = await getDb();
  const items = (
    await db
      .prepare("SELECT id, item_id, institution, created_at FROM plaid_items ORDER BY id DESC")
      .all()
  ).results;
  return NextResponse.json({ configured: plaidConfigured(), items });
}
