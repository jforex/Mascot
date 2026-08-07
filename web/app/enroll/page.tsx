"use client";

import { useState } from "react";
import { useAccount, useWriteContract } from "wagmi";
import { parseUnits } from "viem";
import Link from "next/link";
import { LegacyProviderBanner } from "../legacy-provider-banner";
import { CONTRACTS, policyRegistryAbi, USDC_DECIMALS } from "@/lib/contracts";
import { hashIdentifier, hashBatch } from "@/lib/hash";

type Row = { id: string; cap: string };
const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";

export default function Enroll() {
  const { isConnected } = useAccount();
  const { writeContract, isPending, data: txHash } = useWriteContract();
  const [policyId, setPolicyId] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [rosterSaveError, setRosterSaveError] = useState("");

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result);
        const lines = text.split(/\r?\n/).filter((l) => l.trim());
        // Expect header: identifier,cap  (cap in whole USDC)
        const body = lines[0].toLowerCase().includes("identifier") ? lines.slice(1) : lines;
        const parsed: Row[] = body.map((l) => {
          const [id, cap] = l.split(",").map((s) => s.trim());
          if (!id || !cap) throw new Error("Each row needs: identifier,cap");
          return { id, cap };
        });
        setRows(parsed);
      } catch (err: any) {
        setError(err.message);
        setRows([]);
      }
    };
    reader.readAsText(file);
  }

  async function submit() {
    if (!policyId || rows.length === 0) return;
    const identifierHashes = rows.map((r) => hashIdentifier(r.id));
    const caps = rows.map((r) => parseUnits(r.cap, USDC_DECIMALS));
    const batchHash = hashBatch(rows);
    writeContract({
      address: CONTRACTS.policyRegistry,
      abi: policyRegistryAbi,
      functionName: "enrollBatch",
      args: [policyId as `0x${string}`, identifierHashes, caps, batchHash],
    });

    // The hashes are already computed client-side, so the off-chain roster
    // (which claimer hashes exist for this policy — see agent/src/storage/
    // policies.ts) can be recorded right away rather than waiting on tx
    // confirmation. Cap/remaining shown in "My Policies" always come live
    // from the contracts — this list only supplies which hashes to look up.
    setRosterSaveError("");
    try {
      const r = await fetch(`${AGENT_URL}/enrollments`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          policyId,
          rows: rows.map((row, i) => ({ identifierHash: identifierHashes[i], cap: row.cap })),
        }),
      });
      if (!r.ok) throw new Error(await r.text());
    } catch (e: any) {
      setRosterSaveError(`Enrolled on-chain, but couldn't save the claimer list to My Policies: ${e.message}. Claims will still work.`);
    }
  }

  return (
    <div className="py-6 max-w-2xl">
      <LegacyProviderBanner />

      <p className="eyebrow mb-2">Step 2</p>
      <h1 className="font-display text-3xl font-bold text-soft mb-6">Enroll claimers</h1>

      <div className="card p-6 space-y-5">
        <div>
          <label className="eyebrow block mb-2">Policy ID</label>
          <input className="field mono text-sm" value={policyId}
            onChange={(e) => setPolicyId(e.target.value)}
            placeholder="0x… (from the policy you created)" />
        </div>

        <div>
          <label className="eyebrow block mb-2">CSV — identifier, cap</label>
          <input type="file" accept=".csv" onChange={onFile}
            className="text-sm text-mute file:mr-3 file:btn-ghost file:text-sm file:cursor-pointer" />
          <p className="text-xs text-mute mt-2">
            Two columns: the identifier (matches the type on the policy) and each
            claimer's triage cap in USDC. Identifiers are hashed before anything
            touches the chain.
          </p>
        </div>

        {error && <p className="text-sm text-alert">{error}</p>}

        {rows.length > 0 && (
          <div className="card p-4 max-h-56 overflow-auto">
            <p className="eyebrow mb-2">{rows.length} claimers ready</p>
            <table className="w-full text-sm">
              <tbody>
                {rows.slice(0, 8).map((r, i) => (
                  <tr key={i} className="border-b border-line/40">
                    <td className="py-1 mono text-soft">{r.id}</td>
                    <td className="py-1 mono text-mute text-right">${r.cap}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 8 && <p className="text-xs text-mute mt-2">+{rows.length - 8} more</p>}
          </div>
        )}

        <button className="btn w-full"
          disabled={!isConnected || !policyId || rows.length === 0 || isPending}
          onClick={submit}>
          {isPending ? "Confirm in wallet…" : `Enroll ${rows.length || ""} claimers`}
        </button>

        {txHash && (
          <div className="text-sm space-y-2">
            <p className="text-healthy">
              Anchored · <span className="mono">{txHash.slice(0, 10)}…</span>
            </p>
            <Link href="/policies" className="text-act hover:underline font-medium block">
              View enrolled claimers in My Policies →
            </Link>
          </div>
        )}
        {rosterSaveError && <p className="text-sm text-alert">{rosterSaveError}</p>}
      </div>
    </div>
  );
}
