import { getCloudflareContext } from "@opennextjs/cloudflare";

// Storage is Cloudflare D1 (SQLite). Locally, `next dev` and `wrangler dev`
// provide a miniflare-backed local D1 automatically; in production it's the
// database bound as "DB" in wrangler.jsonc.

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { last_row_id: number; changes: number } }>;
}

export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(stmts: D1PreparedStatement[]): Promise<unknown[]>;
}

const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS plaid_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id TEXT NOT NULL UNIQUE,
    access_token_enc TEXT NOT NULL,
    institution TEXT,
    cursor TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'checking',
    institution TEXT,
    balance REAL NOT NULL DEFAULT 0,
    mask TEXT,
    plaid_item_id INTEGER REFERENCES plaid_items(id) ON DELETE CASCADE,
    plaid_account_id TEXT UNIQUE,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    amount REAL NOT NULL,
    merchant TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Other',
    bucket TEXT NOT NULL DEFAULT 'want',
    notes TEXT,
    account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
    plaid_txn_id TEXT UNIQUE,
    source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date)`,
  `CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 0,
    monthly_income REAL NOT NULL DEFAULT 0,
    needs_pct REAL NOT NULL DEFAULT 50,
    wants_pct REAL NOT NULL DEFAULT 30,
    savings_pct REAL NOT NULL DEFAULT 20,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS debts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    balance REAL NOT NULL DEFAULT 0,
    apr REAL NOT NULL DEFAULT 0,
    min_payment REAL NOT NULL DEFAULT 0,
    kind TEXT NOT NULL DEFAULT 'credit_card',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'investment',
    value REAL NOT NULL DEFAULT 0,
    annual_growth_pct REAL NOT NULL DEFAULT 7,
    monthly_contribution REAL NOT NULL DEFAULT 0,
    employer_match_monthly REAL NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS income_streams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    frequency TEXT NOT NULL DEFAULT 'monthly',
    type TEXT NOT NULL DEFAULT 'salary',
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

let migrated = false; // once per isolate; statements are all IF NOT EXISTS

export async function getDb(): Promise<D1Database> {
  const { env } = await getCloudflareContext({ async: true });
  const db = (env as { DB?: D1Database }).DB;
  if (!db) {
    throw new Error(
      "D1 binding 'DB' is missing. Create a database with `npx wrangler d1 create rocket-db` and put its id in wrangler.jsonc."
    );
  }
  if (!migrated) {
    await db.batch(SCHEMA.map((sql) => db.prepare(sql)));
    migrated = true;
  }
  return db;
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT value FROM settings WHERE key = ?")
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db
    .prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    )
    .bind(key, value)
    .run();
}
