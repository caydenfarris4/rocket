import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { plaidRequest } from "@/lib/plaid";

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAuth();
  if (denied) return denied;
  const { id } = await ctx.params;
  const db = getDb();
  const item = db.prepare("SELECT * FROM plaid_items WHERE id = ?").get(Number(id)) as
    | { id: number; access_token_enc: string }
    | undefined;
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    // revoke the token at Plaid so the connection is truly severed
    await plaidRequest("/item/remove", { access_token: decrypt(item.access_token_enc) });
  } catch {
    // still delete locally even if the remote revoke fails
  }
  db.prepare("DELETE FROM plaid_items WHERE id = ?").run(item.id);
  return NextResponse.json({ ok: true });
}
