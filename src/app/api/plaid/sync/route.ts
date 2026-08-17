import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { plaidRequest } from "@/lib/plaid";
import { guessBucket, mapPlaidCategory } from "@/lib/finance";

interface PlaidTxn {
  transaction_id: string;
  account_id: string;
  date: string;
  name: string;
  merchant_name: string | null;
  amount: number; // positive = money out
  personal_finance_category?: { primary: string };
}

interface SyncResponse {
  added: PlaidTxn[];
  modified: PlaidTxn[];
  removed: { transaction_id: string }[];
  next_cursor: string;
  has_more: boolean;
  accounts?: { account_id: string; balances: { current: number | null } }[];
}

export async function POST() {
  const denied = await requireAuth();
  if (denied) return denied;
  const db = getDb();
  const items = db.prepare("SELECT * FROM plaid_items").all() as {
    id: number;
    access_token_enc: string;
    cursor: string | null;
  }[];
  if (items.length === 0) {
    return NextResponse.json({ error: "No bank connections yet" }, { status: 400 });
  }

  let added = 0;
  let removed = 0;
  try {
    for (const item of items) {
      const accessToken = decrypt(item.access_token_enc);
      let cursor = item.cursor ?? undefined;
      let hasMore = true;
      while (hasMore) {
        const data = await plaidRequest<SyncResponse>("/transactions/sync", {
          access_token: accessToken,
          cursor,
        });
        for (const t of [...data.added, ...data.modified]) {
          if (t.amount <= 0) continue; // skip income/refunds — expenses only
          const account = db
            .prepare("SELECT id FROM accounts WHERE plaid_account_id = ?")
            .get(t.account_id) as { id: number } | undefined;
          const category = mapPlaidCategory(t.personal_finance_category?.primary);
          db.prepare(
            `INSERT INTO expenses (date, amount, merchant, category, bucket, account_id, plaid_txn_id, source)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'plaid')
             ON CONFLICT(plaid_txn_id) DO UPDATE SET
               date = excluded.date, amount = excluded.amount, merchant = excluded.merchant`
          ).run(
            t.date,
            t.amount,
            (t.merchant_name || t.name || "Unknown").slice(0, 200),
            category,
            guessBucket(category),
            account?.id ?? null,
            t.transaction_id
          );
          added++;
        }
        for (const r of data.removed) {
          db.prepare("DELETE FROM expenses WHERE plaid_txn_id = ?").run(r.transaction_id);
          removed++;
        }
        cursor = data.next_cursor;
        hasMore = data.has_more;
      }
      db.prepare("UPDATE plaid_items SET cursor = ? WHERE id = ?").run(cursor, item.id);

      // refresh balances
      const bal = await plaidRequest<{
        accounts: { account_id: string; balances: { current: number | null } }[];
      }>("/accounts/get", { access_token: accessToken });
      for (const a of bal.accounts) {
        db.prepare(
          "UPDATE accounts SET balance = ?, updated_at = datetime('now') WHERE plaid_account_id = ?"
        ).run(a.balances.current ?? 0, a.account_id);
      }
    }
    return NextResponse.json({ ok: true, added, removed });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
