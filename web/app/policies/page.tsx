"use client";

import { useEffect, useState } from "react";
import { useAccount, useReadContracts, useWriteContract } from "wagmi";
import Link from "next/link";
import { LegacyProviderBanner } from "../legacy-provider-banner";
import { CONTRACTS, policyRegistryAbi, vaultAbi, USDC_DECIMALS } from "@/lib/contracts";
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

export default function MyPolicies() {
  const { address, isConnected } = useAccount();

  const [records, setRecords] = useState<PolicyRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!address) { setRecords([]); return; }
    setLoading(true);
    setLoadError("");
    fetch(`${AGENT_URL}/policies/${address}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error || data.ok === false) throw new Error(data.reason ?? data.error ?? "Failed to load");
        setRecords(data.policies ?? []);
      })
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, [address]);

  // Batch-read live on-chain status (active/paused) + struct fields for every
  // policy this provider has created — the off-chain store only tells us
  // *which* policies exist, not their current active flag.
  const { data: onChainData, refetch } = useReadContracts({
    contracts: records.map((r) => ({
      address: CONTRACTS.policyRegistry,
      abi: policyRegistryAbi,
      functionName: "policies" as const,
      args: [r.policyId as `0x${string}`],
    })),
    query: { enabled: records.length > 0 },
  });

  function copyId(id: string) {
    navigator.clipboard.writeText(id).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
    });
  }

  return (
    <div className="py-6 max-w-3xl">
      <LegacyProviderBanner />

      <div className="flex items-end justify-between mb-6">
        <div>
          <p className="eyebrow mb-2 rise">Provider console</p>
          <h1 className="rise font-display text-4xl font-bold text-ink">My policies</h1>
        </div>
        <Link href="/policy" className="btn text-sm">New policy</Link>
      </div>

      {!isConnected && (
        <div className="card p-6 text-mute text-sm">Connect your wallet to see the policies you've created.</div>
      )}

      {isConnected && loading && <div className="card p-6 text-mute text-sm">Loading…</div>}

      {isConnected && loadError && (
        <div className="card p-6 text-sm text-alert">
          Couldn't reach the agent to list your policies: {loadError}
        </div>
      )}

      {isConnected && !loading && !loadError && records.length === 0 && (
        <div className="card p-6 text-mute text-sm">
          No policies found for this wallet yet. <Link href="/policy" className="text-act hover:underline">Create one →</Link>
        </div>
      )}

      <div className="space-y-4">
        {records.map((rec, i) => {
          const onChain = onChainData?.[i];
          const struct = onChain?.status === "success" ? (onChain.result as any) : null;
          const active: boolean | null = struct ? Boolean(struct[6]) : null;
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
                  policyId={rec.policyId as `0x${string}`}
                  active={active}
                  onChanged={() => refetch()}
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
                <Link href="/enroll" className="text-mute hover:text-act">Enroll more →</Link>
              </div>

              {isExpanded && <ClaimerList policyId={rec.policyId} />}
            </div>
          );
        })}
      </div>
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
  policyId, active, onChanged,
}: { policyId: `0x${string}`; active: boolean | null; onChanged: () => void }) {
  const { writeContract, isPending } = useWriteContract();

  function toggle() {
    if (active === null) return;
    writeContract(
      {
        address: CONTRACTS.policyRegistry,
        abi: policyRegistryAbi,
        functionName: "setActive",
        args: [policyId, !active],
      },
      { onSuccess: () => setTimeout(onChanged, 2000) }, // give the RPC a moment to reflect the new state
    );
  }

  return (
    <button
      className="btn-ghost text-xs !py-2 !px-3 whitespace-nowrap"
      disabled={active === null || isPending}
      onClick={toggle}
    >
      {isPending ? "Confirm in wallet…" : active ? "Pause" : "Reactivate"}
    </button>
  );
}

function ClaimerList({ policyId }: { policyId: string }) {
  const [hashes, setHashes] = useState<{ identifierHash: string; cap: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
  // come straight from the contracts.
  const { data: caps } = useReadContracts({
    contracts: hashes.map((h) => ({
      address: CONTRACTS.policyRegistry,
      abi: policyRegistryAbi,
      functionName: "capOf" as const,
      args: [policyId as `0x${string}`, h.identifierHash as `0x${string}`],
    })),
    query: { enabled: hashes.length > 0 },
  });

  const capValues = hashes.map((_, i) => (caps?.[i]?.status === "success" ? (caps[i].result as bigint) : undefined));

  const { data: remaining } = useReadContracts({
    contracts: hashes.map((h, i) => ({
      address: CONTRACTS.vault,
      abi: vaultAbi,
      functionName: "remainingLimit" as const,
      args: [policyId as `0x${string}`, h.identifierHash as `0x${string}`, capValues[i] ?? 0n],
    })),
    query: { enabled: capValues.every((c) => c !== undefined) && hashes.length > 0 },
  });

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
            {hashes.map((h, i) => {
              const cap = capValues[i];
              const rem = remaining?.[i]?.status === "success" ? (remaining[i].result as bigint) : undefined;
              return (
                <tr key={h.identifierHash} className="border-t border-line/40">
                  <td className="py-1.5 mono text-xs text-ink">{h.identifierHash.slice(0, 18)}…</td>
                  <td className="py-1.5 mono text-xs text-mute text-right">
                    {cap !== undefined ? `$${formatUnits(cap, USDC_DECIMALS)}` : "…"}
                  </td>
                  <td className="py-1.5 mono text-xs text-right" style={{ color: rem !== undefined && rem === 0n ? "var(--alert)" : undefined }}>
                    {rem !== undefined ? `$${formatUnits(rem, USDC_DECIMALS)}` : "…"}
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
