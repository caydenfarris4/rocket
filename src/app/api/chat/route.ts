import { NextRequest, NextResponse } from "next/server";
import { requireAuth, rateLimit } from "@/lib/auth";
import { availableProviders, chat, ChatMessage, Provider } from "@/lib/ai";

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  return NextResponse.json({ providers: availableProviders() });
}

export async function POST(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  if (!rateLimit("chat", 30, 60 * 1000)) {
    return NextResponse.json({ error: "Slow down a little — too many messages." }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const provider = body.provider as Provider;
  if (!availableProviders().includes(provider)) {
    return NextResponse.json(
      { error: `Provider "${provider}" is not configured. Add its API key to .env.local.` },
      { status: 400 }
    );
  }
  const messages = (body.messages ?? []) as ChatMessage[];
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.some((m) => !["user", "assistant"].includes(m.role) || typeof m.content !== "string")
  ) {
    return NextResponse.json({ error: "Invalid messages" }, { status: 400 });
  }
  try {
    const reply = await chat(provider, messages.slice(-20));
    return NextResponse.json({ reply });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
