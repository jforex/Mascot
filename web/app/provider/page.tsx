"use client";

// Self-serve provider onboarding — Circle-native, no MetaMask. Mirrors
// app/claim/page.tsx's email -> PIN -> wallet flow exactly, then adds a
// "create your vault" step: the agent deploys a fresh MascotVault via
// Circle's Smart Contract Platform with insurer = this provider's own
// wallet address, so the provider (not the agent) owns and controls it.
//
// This is a NEW route alongside the existing wagmi-based /dashboard,
// /policy, /vault, /enroll — those still work exactly as before, against
// the single hardcoded demo vault, for the already-enrolled test policies.
// This flow is for any new provider who doesn't have a MetaMask wallet.
import { useState, useEffect } from "react";
import Link from "next/link";
import { useProviderWallet } from "@/lib/useProviderWallet";

const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";

interface VaultRecord {
  providerAddress: string;
  vaultAddress: string;
  createdAt: string;
}

export default function ProviderPortal() {
  const { stage, email, setEmail, wallet, status, startLogin } = useProviderWallet();
  const [vault, setVault] = useState<VaultRecord | null>(null);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [vaultError, setVaultError] = useState("");
  const [creating, setCreating] = useState(false);

  // Once the wallet is ready, check whether this provider already has a vault.
  useEffect(() => {
    if (!wallet) return;
    setVaultLoading(true);
    fetch(`${AGENT_URL}/provider/${wallet}`)
      .then((r) => r.json())
      .then((data) => { if (data.ok) setVault(data.record); })
      .catch(() => {})
      .finally(() => setVaultLoading(false));
  }, [wallet]);

  async function createVault() {
    if (!wallet) return;
    setCreating(true);
    setVaultError("");
    try {
      const r = await fetch(`${AGENT_URL}/provider/create-vault`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerAddress: wallet }),
      });
      const data = await r.json();
      if (!data.ok) throw new Error(data.reason || "Vault creation failed");
      setVault(data.record);
    } catch (e: any) {
      setVaultError(e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="py-8 max-w-xl">
      <p className="eyebrow mb-3 rise">Provider portal</p>
      <h1 className="rise font-display font-bold text-ink text-4xl mb-6">Set up your vault</h1>

      {stage === "login" && (
        <div className="card p-8 rise-2 space-y-4">
          <p className="text-mute">
            Sign in with your email. We'll create a secure Circle wallet for you — no
            MetaMask or browser extension needed. You'll own and control your vault
            directly through this wallet.
          </p>
          <input className="field" type="email" placeholder="you@example.com" value={email}
            onChange={(e) => setEmail(e.target.value)} />
          <button className="btn w-full" onClick={startLogin} disabled={!email}>Continue</button>
          {status && <p className="text-sm text-alert">{status}</p>}
        </div>
      )}

      {stage === "creating" && (
        <div className="card p-8 rise-2">
          <p className="text-ink font-semibold">{status}</p>
          <p className="text-sm text-mute mt-2">A Circle wallet is being created and secured with your PIN.</p>
        </div>
      )}

      {stage === "ready" && (
        <div className="space-y-4">
          <div className="card p-6 rise-2">
            <p className="eyebrow mb-1">Your wallet</p>
            <p className="mono text-sm text-ink break-all">{wallet}</p>
          </div>

          {vaultLoading && (
            <div className="card p-6 rise-3 text-sm text-mute">Checking for an existing vault…</div>
          )}

          {!vaultLoading && !vault && (
            <div className="card p-8 rise-3 space-y-4">
              <p className="eyebrow">Create your vault</p>
              <p className="text-sm text-mute">
                Deploys a dedicated MascotVault contract on Arc testnet, owned entirely
                by your wallet above — only you can deposit, withdraw, or authorize the
                claims agent. This is a one-time step; the vault stays yours from here on.
              </p>
              <button className="btn w-full" onClick={createVault} disabled={creating}>
                {creating ? "Deploying vault… (this can take ~30s)" : "Create your vault"}
              </button>
              {vaultError && <p className="text-sm text-alert">{vaultError}</p>}
            </div>
          )}

          {vault && (
            <div className="card p-8 rise-3 space-y-4 border-healthy">
              <p className="eyebrow text-healthy">Vault ready</p>
              <div>
                <p className="text-xs text-mute mb-1">Vault address</p>
                <p className="mono text-sm text-ink break-all">{vault.vaultAddress}</p>
              </div>
              <div className="flex gap-4 text-sm pt-2">
                <Link href="/provider/vault" className="text-act hover:underline font-medium">
                  Fund vault →
                </Link>
                <Link href="/provider/policy" className="text-act hover:underline font-medium">
                  Create a policy →
                </Link>
                <a className="text-act hover:underline font-medium"
                  href={`https://testnet.arcscan.app/address/${vault.vaultAddress}`}
                  target="_blank" rel="noopener noreferrer">
                  View on Arcscan →
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
