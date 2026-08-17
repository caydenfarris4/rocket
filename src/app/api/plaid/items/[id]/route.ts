import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { plaidRequest } from "@/lib/plaid";

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAuth();
  if (denied) return denied;
  const { id } = await ctx.params;
  const db = await getDb();
  const item = await db
    .prepare("SELECT * FROM plaid_items WHERE id = ?")
    .bind(Number(id))
    .first<{ id: number; access_token_enc: string }>();
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    // revoke the token at Plaid so the connection is truly severed
    await plaidRequest("/item/remove", { access_token: await decrypt(item.access_token_enc) });
  } catch {
    // still delete locally even if the remote revoke fails
  }
  await db.prepare("DELETE FROM plaid_items WHERE id = ?").bind(item.id).run();
  return NextResponse.json({ ok: true });
}
