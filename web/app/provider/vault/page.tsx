"use client";

// Circle-native equivalent of app/vault/page.tsx — same fund/withdraw/rules
// actions, but every write goes through the provider's own Circle wallet
// (executeContract from useProviderWallet) instead of wagmi's
// useWriteContract, because the vault's owner is now that Circle wallet, not
// a MetaMask account. approve() also targets USDC directly, same two-step
// deposit flow as the original page.
import { useState, useEffect } from "react";
import { parseUnits, formatUnits, isAddress } from "viem";
import { useProviderWallet } from "@/lib/useProviderWallet";
import { CONTRACTS, USDC_DECIMALS } from "@/lib/contracts";

const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";

export default function ProviderVaultPage() {
  const { stage, email, setEmail, wallet, status, startLogin, executeContract } = useProviderWallet();
  const [vaultAddress, setVaultAddress] = useState<string | null>(null);
  const [vaultLoading, setVaultLoading] = useState(false);

  const [amount, setAmount] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sendTo, setSendTo] = useState("");
  const [deployAbove, setDeployAbove] = useState("");
  const [deployPct, setDeployPct] = useState("");
  const [redeemBelow, setRedeemBelow] = useState("");
  const [redeemTo, setRedeemTo] = useState("");
  const [agentAddress, setAgentAddress] = useState<string | null>(null);
  const [agentBalance, setAgentBalance] = useState<bigint | null>(null);
  const [vaultAgent, setVaultAgent] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [actionStatus, setActionStatus] = useState("");
  const [lastTx, setLastTx] = useState<string | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);

  const isAuthorized = !!(vaultAgent && agentAddress && vaultAgent.toLowerCase() === agentAddress.toLowerCase());

  useEffect(() => {
    if (!wallet) return;
    setVaultLoading(true);
    fetch(`${AGENT_URL}/provider/${wallet}`)
      .then((r) => r.json())
      .then((data) => { if (data.ok && data.record) setVaultAddress(data.record.vaultAddress); })
      .catch(() => {})
      .finally(() => setVaultLoading(false));
  }, [wallet]);

  async function refreshVaultBalance() {
    if (!vaultAddress) return;
    try {
      const r = await fetch(`${AGENT_URL}/provider/vault-balance/${vaultAddress}`);
      const data = await r.json();
      if (data.ok) setBalance(BigInt(data.balance));
    } catch {}
  }
  async function refreshVaultAgent() {
    if (!vaultAddress) return;
    try {
      const r = await fetch(`${AGENT_URL}/provider/vault-agent/${vaultAddress}`);
      const data = await r.json();
      if (data.ok) setVaultAgent(data.agent);
    } catch {}
  }
  useEffect(() => { refreshVaultBalance(); refreshVaultAgent(); }, [vaultAddress]);

  useEffect(() => {
    fetch(`${AGENT_URL}/agent-address`)
      .then((r) => r.json())
      .then((data) => { if (data.ok) setAgentAddress(data.address); })
      .catch(() => {});
    fetch(`${AGENT_URL}/agent-balance`)
      .then((r) => r.json())
      .then((data) => { if (data.ok) setAgentBalance(BigInt(data.balance)); })
      .catch(() => {});
  }, []);

  async function run(label: string, args: Parameters<typeof executeContract>[0]) {
    setBusy(true);
    setActionStatus(`Confirm "${label}" with your PIN…`);
    setLastTx(null);
    try {
      const tx = await executeContract(args);
      setActionStatus(`${label} confirmed.`);
      setLastTx(tx ?? null);
      await Promise.all([refreshVaultBalance(), refreshVaultAgent()]);
    } catch (e: any) {
      setActionStatus(`${label} failed: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  function approve() {
    if (!amount || !vaultAddress) return;
    run("Approve", {
      contractAddress: CONTRACTS.usdc,
      abiFunctionSignature: "approve(address,uint256)",
      abiParameters: [vaultAddress, parseUnits(amount, USDC_DECIMALS).toString()],
    });
  }
  function deposit() {
    if (!amount || !vaultAddress) return;
    run("Deposit", {
      contractAddress: vaultAddress,
      abiFunctionSignature: "deposit(uint256)",
      abiParameters: [parseUnits(amount, USDC_DECIMALS).toString()],
    });
  }
  // Sends to any address via withdrawTo — only vaults deployed after this
  // capability was added to MascotVault.sol have it; earlier vaults (the
  // shared demo vault and any provider vault deployed before this change,
  // e.g. 0xd505...5961) only have plain withdraw()-to-self and will revert
  // "function selector not recognized" if this is called against them.
  function sendUsdc() {
    if (!sendAmount || !vaultAddress || !isAddress(sendTo)) return;
    run("Send", {
      contractAddress: vaultAddress,
      abiFunctionSignature: "withdrawTo(address,uint256)",
      abiParameters: [sendTo, parseUnits(sendAmount, USDC_DECIMALS).toString()],
    });
  }
  function authorizeAgent() {
    if (!vaultAddress || !agentAddress) return;
    run("Authorize claims agent", {
      contractAddress: vaultAddress,
      abiFunctionSignature: "setAgent(address)",
      abiParameters: [agentAddress],
    });
  }
  function revokeAgent() {
    if (!vaultAddress) return;
    run("Revoke claims agent", {
      contractAddress: vaultAddress,
      abiFunctionSignature: "revokeAgent()",
      abiParameters: [],
    });
  }
  function saveRules() {
    if (!vaultAddress) return;
    run("Save rules", {
      contractAddress: vaultAddress,
      abiFunctionSignature: "setRules(uint256,uint16,uint256,uint256)",
      abiParameters: [
        parseUnits(deployAbove || "0", USDC_DECIMALS).toString(),
        String(Math.round(Number(deployPct || "0") * 100)),
        parseUnits(redeemBelow || "0", USDC_DECIMALS).toString(),
        parseUnits(redeemTo || "0", USDC_DECIMALS).toString(),
      ],
    });
  }

  return (
    <div className="py-6 max-w-2xl space-y-8">
      <div>
        <p className="eyebrow mb-2">Your vault</p>
        <h1 className="font-display text-3xl font-bold text-soft">Fund vault & set rules</h1>
      </div>

      {stage === "login" && (
        <div className="card p-8 space-y-4">
          <p className="text-mute">Sign in with the email you used to create your vault.</p>
          <input className="field" type="email" placeholder="you@example.com" value={email}
            onChange={(e) => setEmail(e.target.value)} />
          <button className="btn w-full" onClick={startLogin} disabled={!email}>Continue</button>
          {status && <p className="text-sm text-alert">{status}</p>}
        </div>
      )}

      {stage === "creating" && <div className="card p-8"><p className="text-ink font-semibold">{status}</p></div>}

      {stage === "ready" && vaultLoading && (
        <div className="card p-6 text-sm text-mute">Looking up your vault…</div>
      )}

      {stage === "ready" && !vaultLoading && !vaultAddress && (
        <div className="card p-6 text-sm text-alert">
          No vault found for this wallet yet. <a href="/provider" className="text-act hover:underline">Create one first →</a>
        </div>
      )}

      {stage === "ready" && vaultAddress && (
        <>
          <div className="card p-6 space-y-1">
            <p className="text-xs text-mute">Vault address</p>
            <p className="mono text-sm text-ink break-all">{vaultAddress}</p>
            <p className="text-xs text-mute mt-2">
              Reserve: <span className="mono text-ink">${balance !== null ? formatUnits(balance, USDC_DECIMALS) : "…"}</span>
            </p>
          </div>

          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Claims agent</p>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                isAuthorized ? "bg-healthy/15 text-healthy" : "bg-mute/15 text-mute"
              }`}>
                {vaultAgent === null ? "Checking…" : isAuthorized ? "● Authorized" : "○ Not authorized"}
              </span>
            </div>
            <p className="text-sm text-mute">
              Authorizes Mascot's claims agent to pay verified claims from this vault,
              capped per-claimer — it can never withdraw to an arbitrary address or exceed
              caps. Required once, before any claim on your policies can pay out. You can
              revoke it at any time.
            </p>
            <div className="text-xs text-mute space-y-1">
              <p className="mono break-all">Agent address: {agentAddress ?? "…"}</p>
              <p className="mono">
                Agent gas balance: {agentBalance !== null ? `$${formatUnits(agentBalance, USDC_DECIMALS)}` : "…"}
              </p>
            </div>
            {isAuthorized ? (
              <button className="btn-ghost w-full !border-alert text-alert" disabled={busy} onClick={revokeAgent}>
                Revoke claims agent
              </button>
            ) : (
              <button className="btn w-full" disabled={busy || !agentAddress} onClick={authorizeAgent}>
                Authorize claims agent
              </button>
            )}
          </div>

          <div className="card p-6 space-y-4">
            <p className="eyebrow">Fund reserve</p>
            <input className="field mono" value={amount} onChange={(e) => setAmount(e.target.value)}
              placeholder="USDC amount" />
            <div className="flex gap-3">
              <button className="btn-ghost flex-1" disabled={busy || !amount} onClick={approve}>1 · Approve</button>
              <button className="btn flex-1" disabled={busy || !amount} onClick={deposit}>2 · Deposit</button>
            </div>
            <p className="text-xs text-mute">
              Approve lets the vault pull your USDC; deposit moves it in. Each step needs
              its own PIN confirmation.
            </p>
          </div>

          <div className="card p-6 space-y-4">
            <p className="eyebrow">Send</p>
            <input className="field mono" value={sendTo} onChange={(e) => setSendTo(e.target.value)}
              placeholder="Destination address (0x…)" />
            <div className="flex items-center gap-2">
              <button type="button" className="text-xs text-act hover:underline shrink-0"
                onClick={() => wallet && setSendTo(wallet)}>
                Use my wallet
              </button>
            </div>
            <input className="field mono" value={sendAmount} onChange={(e) => setSendAmount(e.target.value)}
              placeholder="USDC amount" />
            <button className="btn w-full" disabled={busy || !sendAmount || !isAddress(sendTo)} onClick={sendUsdc}>
              Send
            </button>
            <p className="text-xs text-mute">
              Sends straight from the vault to any address you choose — no approval step
              needed. Requires a vault deployed with the withdrawTo capability; vaults
              created before this update only support withdrawing to your own wallet and
              will reject this call.
            </p>
          </div>

          <div className="card p-6 space-y-4">
            <p className="eyebrow">Yield rules</p>
            <div className="grid grid-cols-2 gap-3">
              <Labeled label="Deploy when reserve ≥ (USDC)">
                <input className="field mono" value={deployAbove} onChange={(e) => setDeployAbove(e.target.value)} placeholder="1000000" />
              </Labeled>
              <Labeled label="Deploy share (%)">
                <input className="field mono" value={deployPct} onChange={(e) => setDeployPct(e.target.value)} placeholder="50" />
              </Labeled>
              <Labeled label="Redeem when reserve < (USDC)">
                <input className="field mono" value={redeemBelow} onChange={(e) => setRedeemBelow(e.target.value)} placeholder="200000" />
              </Labeled>
              <Labeled label="Restore reserve to (USDC)">
                <input className="field mono" value={redeemTo} onChange={(e) => setRedeemTo(e.target.value)} placeholder="200000" />
              </Labeled>
            </div>
            <button className="btn w-full" disabled={busy} onClick={saveRules}>Save rules</button>
          </div>

          {actionStatus && (
            <p className={`text-sm ${actionStatus.includes("failed") ? "text-alert" : "text-mute"}`}>{actionStatus}</p>
          )}
          {lastTx && (
            <a className="text-act hover:underline text-sm" href={`https://testnet.arcscan.app/tx/${lastTx}`}
              target="_blank" rel="noopener noreferrer">
              View transaction on Arcscan →
            </a>
          )}
        </>
      )}
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-mute block mb-1">{label}</label>
      {children}
    </div>
  );
}
