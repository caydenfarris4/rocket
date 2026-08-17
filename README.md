# 🚀 Rocket — your personal finance app

A private, single-user Rocket Money-style app. Runs on Cloudflare Workers with
a Cloudflare D1 (SQLite) database — or fully locally in dev, where a local D1
instance is emulated for you automatically.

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

## Local development

```bash
npm install
cp .env.example .env.local   # optional — fill in what you use
npm run dev
```

Open http://localhost:3000. On first launch you'll create a password; after
that the app is locked behind it. Local data lives in `.wrangler/state/`
(a miniflare-emulated D1 database).

`npm run preview` builds the real Worker bundle and serves it with
`wrangler dev` — closest thing to production.

## Deploying to Cloudflare (one-time setup)

The repo is ready for Cloudflare Workers Builds (deploy command:
`npx wrangler versions upload` — the build step runs automatically via the
`build.command` in `wrangler.jsonc`). Before the first deploy you must:

1. **Create the D1 database** (from your machine, logged into wrangler):

   ```bash
   npx wrangler d1 create rocket-db
   ```

   Paste the `database_id` it prints into `wrangler.jsonc`, commit, and push.

2. **Set the encryption secret** (required):

   ```bash
   openssl rand -hex 32               # generate a key — save it somewhere safe!
   npx wrangler secret put APP_ENCRYPTION_KEY
   ```

3. **Optional secrets** for bank sync and the AI advisor:

   ```bash
   npx wrangler secret put PLAID_CLIENT_ID
   npx wrangler secret put PLAID_SECRET
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put OPENAI_API_KEY
   ```

   (`PLAID_ENV` is a plain var in `wrangler.jsonc`; flip it to `production`
   when your Plaid production access is approved.)

The schema creates itself on first request — no migration step needed.

## Connecting your bank (Plaid)

1. Create a free account at https://dashboard.plaid.com and grab your
   `client_id` and sandbox `secret`.
2. Set them as secrets (above) or in `.env.local` for local dev.
3. In **Accounts & Banks**, click **Connect a bank**. In sandbox, pick any bank
   and log in with `user_good` / `pass_good`.
4. Apply for Plaid production access (free for small personal use via their
   Limited Production) and flip `PLAID_ENV=production` to link your real bank.

Stripe was considered, but Stripe doesn't do consumer bank-transaction
aggregation — Plaid is the right tool for pulling your accounts and
transactions (it's what Rocket Money itself uses).

## AI Advisor

Add any of `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY` (secrets in
prod, `.env.local` in dev). Configure more than one and switch providers in
the chat UI to compare answers from multiple AI sources.

## Security model

- **Password lock** — PBKDF2-SHA256 hashed password, httpOnly `SameSite=Strict`
  session cookies, login rate-limited
- **Field-level encryption** — Plaid access tokens are AES-256-GCM encrypted at
  rest with `APP_ENCRYPTION_KEY` (Web Crypto — never stored in plaintext)
- **Hardened headers** — strict CSP (only Plaid's CDN allowed), `frame-ancestors
  'none'`, `nosniff`, no referrer
- **Nothing leaves your control** except calls you explicitly make: Plaid (bank
  sync) and the AI provider you pick (summary only — never account numbers or tokens)

### Don't lose your data — back it up

Your data lives in the `rocket-db` D1 database. Back it up any time with:

```bash
npx wrangler d1 export rocket-db --remote --output backup.sql
```

Also keep a copy of your `APP_ENCRYPTION_KEY` — without it, stored Plaid
tokens can't be decrypted. Restore with
`npx wrangler d1 execute rocket-db --remote --file backup.sql`.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Cloudflare Workers via
@opennextjs/cloudflare · Cloudflare D1 · Recharts
