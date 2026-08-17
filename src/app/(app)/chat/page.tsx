"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/format";
import { PageHeader, inputCls, btnCls } from "@/components/ui";

type Provider = "claude" | "gemini" | "openai";

interface Msg {
  role: "user" | "assistant";
  content: string;
  provider?: Provider;
}

const providerMeta: Record<Provider, { label: string; env: string }> = {
  claude: { label: "Claude", env: "ANTHROPIC_API_KEY" },
  gemini: { label: "Gemini", env: "GEMINI_API_KEY" },
  openai: { label: "GPT", env: "OPENAI_API_KEY" },
};

const starters = [
  "Where am I overspending?",
  "Build me a realistic budget from my actual spending.",
  "What order should I pay off my debts in?",
  "Am I on track to retire comfortably?",
];

export default function ChatPage() {
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ providers: Provider[] }>("/api/chat")
      .then((d) => {
        setProviders(d.providers);
        setProvider(d.providers[0] ?? null);
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || !provider || busy) return;
    setError("");
    setInput("");
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setBusy(true);
    try {
      const { reply } = await api<{ reply: string }>("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          provider,
          messages: next.map(({ role, content }) => ({ role, content })),
        }),
      });
      setMessages([...next, { role: "assistant", content: reply, provider }]);
    } catch (err) {
      setError((err as Error).message);
      setMessages(messages);
      setInput(content);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col">
      <PageHeader
        title="AI Advisor"
        sub="Ask about your own numbers. A summary of your data is sent only to the provider you pick."
        action={
          providers && providers.length > 0 ? (
            <div className="flex gap-1 rounded-lg bg-raised p-1">
              {providers.map((p) => (
                <button
                  key={p}
                  onClick={() => setProvider(p)}
                  className={`rounded-md px-3 py-1.5 text-xs ${
                    provider === p ? "bg-accent text-white font-medium" : "text-muted hover:text-ink"
                  }`}
                >
                  {providerMeta[p].label}
                </button>
              ))}
            </div>
          ) : undefined
        }
      />

      {providers && providers.length === 0 ? (
        <div className="rounded-xl bg-surface border hairline p-6 text-sm text-ink2">
          <p>No AI providers configured yet. Add at least one key to <code className="rounded bg-raised px-1.5 py-0.5 text-xs">.env.local</code>:</p>
          <pre className="mt-2 rounded-lg bg-raised p-3 text-xs text-muted">
{`ANTHROPIC_API_KEY=sk-ant-...   # Claude
GEMINI_API_KEY=...             # Google Gemini
OPENAI_API_KEY=sk-...          # OpenAI`}
          </pre>
          <p className="mt-2 text-xs text-muted">Restart the dev server after editing. You can configure several and switch between them.</p>
        </div>
      ) : (
        <>
          <div className="flex-1 space-y-3 overflow-y-auto rounded-xl bg-surface border hairline p-5">
            {messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center gap-3">
                <p className="text-sm text-muted">Try one of these:</p>
                <div className="flex max-w-md flex-wrap justify-center gap-2">
                  {starters.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="rounded-full border border-baseline px-3 py-1.5 text-xs text-ink2 hover:bg-raised"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[75%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
                    m.role === "user" ? "bg-accent text-white" : "bg-raised text-ink"
                  }`}
                >
                  {m.role === "assistant" && m.provider && (
                    <div className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted">
                      {providerMeta[m.provider].label}
                    </div>
                  )}
                  {m.content}
                </div>
              </div>
            ))}
            {busy && <div className="text-sm text-muted">Thinking…</div>}
            {error && <p className="text-sm text-critical">{error}</p>}
            <div ref={bottomRef} />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="mt-3 flex gap-2"
          >
            <input
              className={inputCls}
              placeholder={provider ? `Ask ${providerMeta[provider].label} about your finances…` : "…"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
            />
            <button className={btnCls} disabled={busy || !input.trim()}>
              Send
            </button>
          </form>
        </>
      )}
    </div>
  );
}
