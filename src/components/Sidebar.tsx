"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/", label: "Dashboard", icon: "◧" },
  { href: "/expenses", label: "Expenses", icon: "⤓" },
  { href: "/budget", label: "Budget Lab", icon: "◔" },
  { href: "/debts", label: "Debt Payoff", icon: "⌁" },
  { href: "/projections", label: "Wealth Projection", icon: "◮" },
  { href: "/calculator", label: "Compound Interest", icon: "∑" },
  { href: "/accounts", label: "Accounts & Banks", icon: "▤" },
  { href: "/chat", label: "AI Advisor", icon: "✦" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r hairline bg-surface">
      <div className="flex items-center gap-2 px-5 py-5">
        <span className="text-xl">🚀</span>
        <span className="text-lg font-semibold tracking-tight">Rocket</span>
        <span className="ml-1 rounded bg-raised px-1.5 py-0.5 text-[10px] font-medium text-muted">
          personal
        </span>
      </div>
      <nav className="flex-1 space-y-0.5 px-3">
        {links.map((l) => {
          const active = pathname === l.href;
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                active
                  ? "bg-raised text-ink font-medium"
                  : "text-ink2 hover:bg-raised hover:text-ink"
              }`}
            >
              <span className="w-4 text-center text-muted">{l.icon}</span>
              {l.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t hairline p-3">
        <button
          onClick={logout}
          className="w-full rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-raised hover:text-ink"
        >
          Lock app
        </button>
      </div>
    </aside>
  );
}
