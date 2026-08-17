import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { plaidConfigured, plaidRequest } from "@/lib/plaid";

export async function POST() {
  const denied = await requireAuth();
  if (denied) return denied;
  if (!plaidConfigured()) {
    return NextResponse.json(
      { error: "Plaid is not configured. Add PLAID_CLIENT_ID and PLAID_SECRET to .env.local." },
      { status: 400 }
    );
  }
  try {
    const data = await plaidRequest<{ link_token: string }>("/link/token/create", {
      user: { client_user_id: "rocket-single-user" },
      client_name: "Rocket (personal)",
      products: ["transactions"],
      country_codes: ["US"],
      language: "en",
    });
    return NextResponse.json({ link_token: data.link_token });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
