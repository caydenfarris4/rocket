// Minimal Plaid REST client. Set PLAID_CLIENT_ID, PLAID_SECRET and
// PLAID_ENV (sandbox | development | production) in .env.local.

const PLAID_HOSTS: Record<string, string> = {
  sandbox: "https://sandbox.plaid.com",
  development: "https://development.plaid.com",
  production: "https://production.plaid.com",
};

export function plaidConfigured(): boolean {
  return !!(process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET);
}

export async function plaidRequest<T = Record<string, unknown>>(
  endpoint: string,
  body: Record<string, unknown>
): Promise<T> {
  const env = process.env.PLAID_ENV || "sandbox";
  const host = PLAID_HOSTS[env] ?? PLAID_HOSTS.sandbox;
  const res = await fetch(`${host}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.PLAID_CLIENT_ID,
      secret: process.env.PLAID_SECRET,
      ...body,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Plaid ${endpoint} failed: ${data.error_code ?? res.status} ${data.error_message ?? ""}`);
  }
  return data as T;
}
