"use client";

import { useAccount, useConnect, useDisconnect, useChainId, useSwitchChain } from "wagmi";
import { arcTestnet } from "@/lib/wagmi";
import Link from "next/link";

function short(a?: string) {
  return a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "";
}

export function ConnectBar() {
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const wrongChain = isConnected && chainId !== arcTestnet.id;

  return (
    <header className="border-b border-line/70 bg-white/40 backdrop-blur-md sticky top-0 z-50">
      <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-xl font-bold text-ink tracking-tight">Mascot</span>
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-mute">
          <Link href="/dashboard" className="hover:text-act transition-colors">Dashboard</Link>
          <Link href="/policy" className="hover:text-act transition-colors">New policy</Link>
          <Link href="/enroll" className="hover:text-act transition-colors">Enroll</Link>
          <Link href="/vault" className="hover:text-act transition-colors">Vault</Link>
        </nav>
        <div className="flex items-center gap-3">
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
