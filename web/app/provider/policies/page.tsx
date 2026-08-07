"use client";

// Circle-native equivalent of app/policies/page.tsx — same off-chain policy
// discovery + live on-chain status, but reads go through the agent's
// read-only endpoints (policy-status, claimer-cap) instead of wagmi's
// useReadContracts, since this flow has no wallet client to drive reads
// with, and writes (setActive) go through the provider's own Circle wallet
// via executeContract instead of wagmi's useWriteContract.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useProviderWallet } from "@/lib/useProviderWallet";
import { CONTRACTS, USDC_DECIMALS } from "@/lib/contracts";
import { formatUnits } from "viem";

type ClaimMode = "verified" | "area";

interface PolicyRecord {
  policyId: string;
  insurer: string;
  name: string;
  region: string;
  peril: string;
  idType: string;
  orgType: string;
  mode: ClaimMode;
  createdAt: string;
}

const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";

export default function ProviderPolicies() {
  const { stage, email, setEmail, wallet, status, startLogin, executeContract } = useProviderWallet();

  const [records, setRecords] = useState<PolicyRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [statusByPolicy, setStatusByPolicy] = useState<Record<string, { active: boolean; vault: string } | null>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!wallet) { setRecords([]); return; }
    setLoading(true);
    setLoadError("");
    fetch(`${AGENT_URL}/policies/${wallet}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error || data.ok === false) throw new Error(data.reason ?? data.error ?? "Failed to load");
        setRecords(data.policies ?? []);
      })
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, [wallet]);

  async function refreshStatus(policyId: string) {
    try {
      const r = await fetch(`${AGENT_URL}/policy-status/${policyId}`);
      const data = await r.json();
      if (data.ok) setStatusByPolicy((cur) => ({ ...cur, [policyId]: { active: data.active, vault: data.vault } }));
    } catch {
      setStatusByPolicy((cur) => ({ ...cur, [policyId]: null }));
    }
  }

  useEffect(() => {
    records.forEach((r) => refreshStatus(r.policyId));
  }, [records]);

  function copyId(id: string) {
    navigator.clipboard.writeText(id).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
    });
  }

  return (
    <div className="py-6 max-w-3xl">
      <div className="flex items-end justify-between mb-6">
        <div>
          <p className="eyebrow mb-2 rise">Provider portal</p>
          <h1 className="rise font-display text-4xl font-bold text-ink">My policies</h1>
        </div>
        <Link href="/provider/policy" className="btn text-sm">New policy</Link>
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

      {stage === "ready" && loading && <div className="card p-6 text-mute text-sm">Loading…</div>}

      {stage === "ready" && loadError && (
        <div className="card p-6 text-sm text-alert">
          Couldn't reach the agent to list your policies: {loadError}
        </div>
      )}

      {stage === "ready" && !loading && !loadError && records.length === 0 && (
        <div className="card p-6 text-mute text-sm">
          No policies found for this wallet yet. <Link href="/provider/policy" className="text-act hover:underline">Create one →</Link>
        </div>
      )}

      {stage === "ready" && (
        <div className="space-y-4">
          {records.map((rec) => {
            const st = statusByPolicy[rec.policyId];
            const active = st === undefined ? null : st?.active ?? null;
            const isExpanded = expanded === rec.policyId;

            return (
              <div key={rec.policyId} className="card p-6 rise-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h2 className="font-display font-bold text-ink text-xl">{rec.name}</h2>
                      <ModeBadge mode={rec.mode} />
                      <StatusBadge active={active} />
                    </div>
                    <p className="text-sm text-mute">{rec.region} · {rec.peril.split(",").join(", ")}</p>
                  </div>
                  <ActiveToggle
                    policyId={rec.policyId}
                    active={active}
                    executeContract={executeContract}
                    onChanged={() => refreshStatus(rec.policyId)}
                  />
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <p className="mono text-xs text-mute break-all">{rec.policyId}</p>
                  <button
                    className="text-xs text-act hover:underline font-medium whitespace-nowrap"
                    onClick={() => copyId(rec.policyId)}
                  >
                    {copiedId === rec.policyId ? "Copied ✓" : "Copy"}
                  </button>
                </div>

                <div className="mt-4 flex items-center gap-4 text-sm">
                  <button
                    className="text-act hover:underline font-medium"
                    onClick={() => setExpanded(isExpanded ? null : rec.policyId)}
                  >
                    {isExpanded ? "Hide claimers ↑" : "View enrolled claimers →"}
                  </button>
                  <Link href="/provider/enroll" className="text-mute hover:text-act">Enroll more →</Link>
                </div>

                {isExpanded && <ClaimerList policyId={rec.policyId} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ModeBadge({ mode }: { mode: ClaimMode }) {
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
      mode === "area" ? "border-act text-act" : "border-line text-mute"
    }`}>
      {mode === "area" ? "Area" : "Verified"}
    </span>
  );
}

function StatusBadge({ active }: { active: boolean | null }) {
  if (active === null) return <span className="text-xs text-mute">…</span>;
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
      active ? "bg-healthy/10 text-healthy" : "bg-alert/10 text-alert"
    }`}>
      {active ? "Active" : "Paused"}
    </span>
  );
}

function ActiveToggle({
  policyId, active, executeContract, onChanged,
}: {
  policyId: string;
  active: boolean | null;
  executeContract: ReturnType<typeof useProviderWallet>["executeContract"];
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    if (active === null) return;
    setBusy(true);
    setError("");
    try {
      await executeContract({
        contractAddress: CONTRACTS.policyRegistry,
        abiFunctionSignature: "setActive(bytes32,bool)",
        abiParameters: [policyId, !active],
      });
      onChanged();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="btn-ghost text-xs !py-2 !px-3 whitespace-nowrap"
        disabled={active === null || busy}
        onClick={toggle}
      >
        {busy ? "Confirm with your PIN…" : active ? "Pause" : "Reactivate"}
      </button>
      {error && <p className="text-xs text-alert max-w-[16rem] text-right">{error}</p>}
    </div>
  );
}

function ClaimerList({ policyId }: { policyId: string }) {
  const [hashes, setHashes] = useState<{ identifierHash: string; cap: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [live, setLive] = useState<Record<string, { cap: bigint; remaining: bigint } | null>>({});

  useEffect(() => {
    setLoading(true);
    setError("");
    fetch(`${AGENT_URL}/enrollments/${policyId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.ok === false) throw new Error(data.reason ?? "Failed to load");
        setHashes(data.rows ?? []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [policyId]);

  // Live on-chain cap + remaining for every enrolled hash — the off-chain
  // list only supplies *which* hashes exist; the numbers themselves always
  // come straight from the contracts, via the agent's read endpoint.
  useEffect(() => {
    hashes.forEach((h) => {
      fetch(`${AGENT_URL}/claimer-cap/${policyId}/${h.identifierHash}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.ok) {
            setLive((cur) => ({ ...cur, [h.identifierHash]: { cap: BigInt(data.cap), remaining: BigInt(data.remaining) } }));
          }
        })
        .catch(() => setLive((cur) => ({ ...cur, [h.identifierHash]: null })));
    });
  }, [hashes, policyId]);

  return (
    <div className="mt-4 pt-4 border-t border-line/70">
      {loading && <p className="text-sm text-mute">Loading claimers…</p>}
      {error && <p className="text-sm text-alert">{error}</p>}
      {!loading && !error && hashes.length === 0 && (
        <p className="text-sm text-mute">No claimers enrolled yet.</p>
      )}
      {hashes.length > 0 && (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-mute">
              <th className="font-medium pb-2">Identifier hash</th>
              <th className="font-medium pb-2 text-right">Cap</th>
              <th className="font-medium pb-2 text-right">Remaining</th>
            </tr>
          </thead>
          <tbody>
            {hashes.map((h) => {
              const l = live[h.identifierHash];
              return (
                <tr key={h.identifierHash} className="border-t border-line/40">
                  <td className="py-1.5 mono text-xs text-ink">{h.identifierHash.slice(0, 18)}…</td>
                  <td className="py-1.5 mono text-xs text-mute text-right">
                    {l ? `$${formatUnits(l.cap, USDC_DECIMALS)}` : "…"}
                  </td>
                  <td className="py-1.5 mono text-xs text-right" style={{ color: l && l.remaining === 0n ? "var(--alert)" : undefined }}>
                    {l ? `$${formatUnits(l.remaining, USDC_DECIMALS)}` : "…"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="text-xs text-mute mt-3">
        Raw identifiers aren't recoverable from their hashes — your original CSV is the record of who's who.
      </p>
    </div>
  );
}
