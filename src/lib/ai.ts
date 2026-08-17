import { getDb } from "./db";

// Multi-provider chat. Configure any of:
//   ANTHROPIC_API_KEY (Claude), GEMINI_API_KEY (Gemini), OPENAI_API_KEY (GPT)
// Only a summary of your finances is sent to the provider you pick — never
// account numbers, tokens, or credentials.

export type Provider = "claude" | "gemini" | "openai";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function availableProviders(): Provider[] {
  const out: Provider[] = [];
  if (process.env.ANTHROPIC_API_KEY) out.push("claude");
  if (process.env.GEMINI_API_KEY) out.push("gemini");
  if (process.env.OPENAI_API_KEY) out.push("openai");
  return out;
}

export async function buildFinancialContext(): Promise<string> {
  const db = await getDb();
  const accounts = (
    await db.prepare("SELECT name, type, institution, balance FROM accounts ORDER BY balance DESC").all()
  ).results;
  const debts = (await db.prepare("SELECT name, balance, apr, min_payment, kind FROM debts").all())
    .results;
  const assets = (
    await db
      .prepare(
        "SELECT name, type, value, annual_growth_pct, monthly_contribution, employer_match_monthly FROM assets"
      )
      .all()
  ).results;
  const income = (await db.prepare("SELECT name, amount, frequency, type FROM income_streams").all())
    .results;
  const budget = await db
    .prepare(
      "SELECT name, monthly_income, needs_pct, wants_pct, savings_pct FROM budgets WHERE is_active = 1"
    )
    .first();
  const spendByCategory = (
    await db
      .prepare(
        `SELECT category, bucket, ROUND(SUM(amount), 2) AS total, COUNT(*) AS n
         FROM expenses WHERE date >= date('now', '-90 days')
         GROUP BY category, bucket ORDER BY total DESC`
      )
      .all()
  ).results;
  const monthlySpend = (
    await db
      .prepare(
        `SELECT strftime('%Y-%m', date) AS month, bucket, ROUND(SUM(amount), 2) AS total
         FROM expenses WHERE date >= date('now', '-6 months')
         GROUP BY month, bucket ORDER BY month`
      )
      .all()
  ).results;

  return [
    "You are a personal finance assistant inside the user's private finance app (a personal Rocket Money-style app).",
    "Answer questions about their data, analyze spending, suggest budget improvements, and help with debt payoff and investment planning.",
    "Be concrete and use their actual numbers. Amounts are USD.",
    "",
    "=== USER FINANCIAL DATA (private, do not repeat verbatim unless asked) ===",
    `Accounts: ${JSON.stringify(accounts)}`,
    `Debts: ${JSON.stringify(debts)}`,
    `Assets & investments: ${JSON.stringify(assets)}`,
    `Income streams: ${JSON.stringify(income)}`,
    `Active budget: ${JSON.stringify(budget ?? "none set")}`,
    `Spending by category (last 90 days): ${JSON.stringify(spendByCategory)}`,
    `Monthly spend by bucket (needs/wants/savings, last 6 months): ${JSON.stringify(monthlySpend)}`,
  ].join("\n");
}

export async function chat(provider: Provider, messages: ChatMessage[]): Promise<string> {
  const system = await buildFinancialContext();
  switch (provider) {
    case "claude":
      return chatClaude(system, messages);
    case "gemini":
      return chatGemini(system, messages);
    case "openai":
      return chatOpenAI(system, messages);
  }
}

async function chatClaude(system: string, messages: ChatMessage[]): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
      max_tokens: 2048,
      system,
      messages,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Claude API error: ${data.error?.message ?? res.status}`);
  return (data.content as { type: string; text?: string }[])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
}

async function chatGemini(system: string, messages: ChatMessage[]): Promise<string> {
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY!,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
      }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(`Gemini API error: ${data.error?.message ?? res.status}`);
  return (
    data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ??
    ""
  );
}

async function chatOpenAI(system: string, messages: ChatMessage[]): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [{ role: "system", content: system }, ...messages],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI API error: ${data.error?.message ?? res.status}`);
  return data.choices?.[0]?.message?.content ?? "";
}
