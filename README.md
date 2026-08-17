# 🚀 Rocket — your personal finance app

A private, single-user Rocket Money-style app. Everything lives in a local
SQLite database on your machine — no cloud, no accounts, no telemetry.

## Features

- **Dashboard** — net worth, monthly spend trend, needs/wants/savings progress
- **Expenses** — manual entry with categories auto-sorted into needs / wants / savings
- **Budget Lab** — build 50/30/20-style budget scenarios and *test* them against
  your real 90-day spending averages before committing
- **Debt Payoff** — enter every debt, pick avalanche or snowball, slide the extra
  payment and watch your debt-free date, total interest, and timeline update live
- **Wealth Projection** — investments, 401(k) with employer match, house
  appreciation, extra income streams; stacked projection of your net worth over time
- **Compound Interest calculator** — quick what-if machine for any investment
- **Accounts & Banks** — manual accounts, or real bank connections via **Plaid**
  (balances + automatic transaction import with category mapping)
- **AI Advisor** — chat about *your* data using Claude, Gemini, or GPT — switchable
  per message; only a summary of your finances is sent, never credentials

## Getting started

```bash
npm install
cp .env.example .env.local   # optional — fill in what you use
npm run dev
```

Open http://localhost:3000. On first launch you'll create a password; after
that the app is locked behind it.

## Connecting your bank (Plaid)

1. Create a free account at https://dashboard.plaid.com and grab your
   `client_id` and sandbox `secret`.
2. Put them in `.env.local` (`PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_ENV=sandbox`).
3. In **Accounts & Banks**, click **Connect a bank**. In sandbox, pick any bank
   and log in with `user_good` / `pass_good`.
4. Apply for Plaid production access (free for small personal use via their
   Limited Production) and flip `PLAID_ENV=production` to link your real bank.

Stripe was considered, but Stripe doesn't do consumer bank-transaction
aggregation — Plaid is the right tool for pulling your accounts and
transactions (it's what Rocket Money itself uses).

## AI Advisor

Add any of `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY` to
`.env.local` and restart. Configure more than one and switch providers in the
chat UI to compare answers from multiple AI sources.

## Security model

- **Password lock** — scrypt-hashed password, httpOnly `SameSite=Strict` session
  cookies, login rate-limited (10 tries / 15 min)
- **Field-level encryption** — Plaid access tokens are AES-256-GCM encrypted at
  rest; the key comes from `APP_ENCRYPTION_KEY` or an auto-generated
  `data/.encryption-key` (mode 600)
- **Hardened headers** — strict CSP (only Plaid's CDN allowed), `frame-ancestors
  'none'`, `nosniff`, no referrer
- **Nothing leaves your machine** except calls you explicitly make: Plaid (bank
  sync) and the AI provider you pick (summary only — never account numbers or tokens)
- **Local-only data** — the entire `data/` directory is gitignored

### Don't lose your data — back it up

Everything is in `data/`:

| File | What it is |
|---|---|
| `data/rocket.db` | all your financial data (SQLite) |
| `data/.encryption-key` | decryption key for bank tokens (unless you set `APP_ENCRYPTION_KEY`) |

Back up the whole `data/` folder somewhere safe (encrypted drive, password
manager attachment). Restoring = dropping the folder back in place.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · better-sqlite3 · Recharts
