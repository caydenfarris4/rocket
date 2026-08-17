import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { encrypt } from "@/lib/crypto";
import { plaidRequest } from "@/lib/plaid";

interface PlaidAccount {
  account_id: string;
  name: string;
  official_name: string | null;
  mask: string | null;
  type: string;
  subtype: string | null;
  balances: { current: number | null; available: number | null };
}

function mapType(type: string, subtype: string | null): string {
  if (type === "depository") return subtype === "savings" ? "savings" : "checking";
  if (type === "credit") return "credit";
  if (type === "investment") return subtype === "401k" ? "retirement" : "investment";
  if (type === "loan") return "loan";
  return "other";
}

export async function POST(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  const { public_token, institution } = await req.json().catch(() => ({}));
  if (typeof public_token !== "string") {
    return NextResponse.json({ error: "Missing public_token" }, { status: 400 });
  }
  try {
    const exchanged = await plaidRequest<{ access_token: string; item_id: string }>(
      "/item/public_token/exchange",
      { public_token }
    );
    const db = await getDb();
    // access token is stored encrypted (AES-256-GCM) — never in plaintext
    await db
      .prepare(
        `INSERT INTO plaid_items (item_id, access_token_enc, institution) VALUES (?, ?, ?)
         ON CONFLICT(item_id) DO UPDATE SET access_token_enc = excluded.access_token_enc`
      )
      .bind(exchanged.item_id, await encrypt(exchanged.access_token), String(institution ?? "").slice(0, 200))
      .run();
    const itemRow = await db
      .prepare("SELECT id FROM plaid_items WHERE item_id = ?")
      .bind(exchanged.item_id)
      .first<{ id: number }>();

    const accountsData = await plaidRequest<{ accounts: PlaidAccount[] }>("/accounts/get", {
      access_token: exchanged.access_token,
    });
    for (const a of accountsData.accounts) {
      await db
        .prepare(
          `INSERT INTO accounts (name, type, institution, balance, mask, plaid_item_id, plaid_account_id, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(plaid_account_id) DO UPDATE SET
             balance = excluded.balance, updated_at = datetime('now')`
        )
        .bind(
          a.official_name || a.name,
          mapType(a.type, a.subtype),
          String(institution ?? "").slice(0, 200),
          a.balances.current ?? a.balances.available ?? 0,
          a.mask,
          itemRow?.id ?? null,
          a.account_id
        )
        .run();
    }
    return NextResponse.json({ ok: true, accounts: accountsData.accounts.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
