"use client";

import { useAccount, useConnect, useDisconnect, useChainId, useSwitchChain } from "wagmi";
import { arcTestnet } from "@/lib/wagmi";
import Link from "next/link";
import { useRole } from "./role-context";

function short(a?: string) {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "";
}

// Each role only ever sees its own surface. Before a role is picked the nav is
// empty, so the landing page's two cards are the only way forward.
const NAV_BY_ROLE = {
  provider: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/policy", label: "New policy" },
    { href: "/enroll", label: "Enroll" },
    { href: "/vault", label: "Vault" },
  ],
  claimer: [{ href: "/claim", label: "File a claim" }],
} as const;

export function ConnectBar() {
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const wrongChain = isConnected && chainId !== arcTestnet.id;
  const { role, clearRole, ready } = useRole();

  // Render no tabs until the stored role is known, so we never briefly show the
  // wrong set on first paint.
  const tabs = ready && role ? NAV_BY_ROLE[role] : [];

  return (
    <header className="border-b border-line/70 bg-white/40 backdrop-blur-md sticky top-0 z-50">
      <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-xl font-bold text-ink tracking-tight">Mascot</span>
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-mute">
          {tabs.map((t) => (
            <Link key={t.href} href={t.href} className="hover:text-act transition-colors">
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {ready && role && (
            <Link href="/" onClick={clearRole}
              className="hidden sm:inline text-xs font-medium text-mute hover:text-act transition-colors">
              Switch role
            </Link>
          )}
          {wrongChain && (
            <button className="btn-ghost text-xs !py-2 !px-3 !border-alert text-alert"
              onClick={() => switchChain({ chainId: arcTestnet.id })}>
              Switch to Arc
            </button>
          )}
          {isConnected ? (
            <button className="btn-ghost text-sm !py-2" onClick={() => disconnect()}>
              <span className="mono">{short(address)}</span>
            </button>
          ) : (
            <button className="btn text-sm !py-2"
              onClick={() => connect({ connector: connectors[0] })}>
              Connect wallet
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 100 100" aria-hidden>
      <polygon points="10,20 50,20 30,58" fill="#159FDC" />
      <polygon points="50,20 90,20 70,58" fill="#E01F1F" />
      <polygon points="30,58 70,58 50,92" fill="#9AA6B5" />
      <circle cx="50" cy="46" r="16" fill="#6FA80E" />
    </svg>
  );
}
