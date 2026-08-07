"use client";

import { useState } from "react";
import { useAccount, useWriteContract } from "wagmi";
import Link from "next/link";
import { LegacyProviderBanner } from "../legacy-provider-banner";
import { CONTRACTS, policyRegistryAbi } from "@/lib/contracts";
import { makePolicyId, hashIdentifierType } from "@/lib/hash";

const PERILS = ["flood", "wildfire", "earthquake", "weather"];
const ORG_TYPES = ["NGO", "Gov agency", "Insurer", "DAO", "Cooperative"];
const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";

type ClaimMode = "verified" | "area";

export default function NewPolicy() {
  const { address, isConnected } = useAccount();
  const { writeContract, isPending, data: txHash } = useWriteContract();

  const [name, setName] = useState("");
  const [region, setRegion] = useState("");
  const [perils, setPerils] = useState<string[]>([]);
  const [idType, setIdType] = useState("national_id");
  const [orgType, setOrgType] = useState("NGO");
  const [mode, setMode] = useState<ClaimMode>("verified");
  const [saveError, setSaveError] = useState("");
  const [createdPolicyId, setCreatedPolicyId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function togglePeril(p: string) {
    setPerils((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
  }

  async function submit() {
    if (!address) return;
    const policyId = makePolicyId(address, name, Date.now());
    const perilStr = perils.join(",");
    // orgType is provider metadata — stored off-chain later; peril string carries coverage.
    writeContract({
      address: CONTRACTS.policyRegistry,
      abi: policyRegistryAbi,
      functionName: "createPolicy",
      args: [policyId, CONTRACTS.vault, name, perilStr, region, hashIdentifierType(idType)],
    });

    // policyId is deterministic client-side, so both records below can be
    // written immediately rather than waiting on tx confirmation.
    //
    // Claim mode: PolicyRegistry.sol has no mode field — redeploying it this
    // close to submission risks the already-enrolled test policy on Arc
    // testnet, so the flag lives in the agent's off-chain registry instead
    // (same file the claim page and pipeline both read from).
    //
    // Policy record: PolicyRegistry.sol also has no list-by-insurer getter,
    // and event-log scanning was tested directly against the deployed
    // contract and found too rate-limited/inconsistent to build "My
    // Policies" on reliably in the time available (see agent/src/storage/
    // policies.ts for the specifics). So the provider's own policy list is
    // recorded here too, at creation time, by the same client that's
    // creating it.
    setSaveError("");
    setCreatedPolicyId(policyId);
    try {
      await Promise.all([
        fetch(`${AGENT_URL}/policy-mode`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ policyId, mode }),
        }).then((r) => { if (!r.ok) throw new Error("saving claim mode failed"); }),
        fetch(`${AGENT_URL}/policies`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ policyId, insurer: address, name, region, peril: perilStr, idType, orgType, mode }),
        }).then((r) => { if (!r.ok) throw new Error("saving to My Policies failed"); }),
      ]);
    } catch (e: any) {
      setSaveError(`Policy created on-chain, but ${e.message}. It will still work for claims — retry recording it later if "My Policies" doesn't show it.`);
    }
  }

  const ready = isConnected && name && region && perils.length > 0;

  return (
    <div className="py-6 max-w-2xl">
      <LegacyProviderBanner />

      <p className="eyebrow mb-2 rise">Step 1</p>
      <h1 className="rise font-display text-4xl font-bold text-ink mb-6">Create a policy</h1>

      <div className="card p-6 space-y-5 rise-2">
        <Field label="Organization type">
          <div className="flex flex-wrap gap-2">
            {ORG_TYPES.map((o) => (
              <button key={o} onClick={() => setOrgType(o)}
                className={`px-3 py-2 rounded-lg border text-sm ${
                  orgType === o ? "border-act text-act font-semibold" : "border-line text-mute"
                }`}>
                {o}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Policy name">
          <input className="field" value={name} onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Delta Flood Relief 2026" />
        </Field>

        <Field label="Region">
          <input className="field" value={region} onChange={(e) => setRegion(e.target.value)}
            placeholder="e.g. Bayelsa, Nigeria" />
        </Field>

        <Field label="Covered perils">
          <div className="flex flex-wrap gap-2">
            {PERILS.map((p) => (
              <button key={p} onClick={() => togglePeril(p)}
                className={`px-3 py-2 rounded-lg border text-sm capitalize ${
                  perils.includes(p) ? "border-act text-act font-semibold" : "border-line text-mute"
                }`}>
                {p}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Claimer identifier type">
          <input className="field" value={idType} onChange={(e) => setIdType(e.target.value)}
            placeholder="national_id, member_number, phone…" />
          <p className="text-xs text-mute mt-1">
            Choose whatever ID your organization already uses. Only its hash is stored on-chain.
          </p>
        </Field>

        <Field label="Claim mode">
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setMode("verified")}
              className={`text-left px-3 py-3 rounded-lg border ${
                mode === "verified" ? "border-act text-act" : "border-line text-mute"
              }`}>
              <p className="font-semibold text-sm">Verified</p>
              <p className="text-xs mt-0.5">Photo required. Damage-scored, payout scaled by severity.</p>
            </button>
            <button onClick={() => setMode("area")}
              className={`text-left px-3 py-3 rounded-lg border ${
                mode === "area" ? "border-act text-act" : "border-line text-mute"
              }`}>
              <p className="font-semibold text-sm">Area</p>
              <p className="text-xs mt-0.5">No photo. Full cap pays out once the peril is verified for their location.</p>
            </button>
          </div>
        </Field>

        <p className="text-xs text-mute bg-silver/60 rounded-lg px-3 py-2.5 border border-line/60">
          This form doesn't set payout amounts. Each claimer's cap is set individually
          during enrollment — you'll upload a CSV of <span className="mono">identifier,cap</span> on
          the next step.
        </p>

        <button className="btn w-full" disabled={!ready || isPending} onClick={submit}>
          {isPending ? "Confirm in wallet…" : "Create policy"}
        </button>

        {txHash && (
          <p className="text-sm font-semibold text-healthy">
            Submitted · <span className="mono">{txHash.slice(0, 10)}…</span>
          </p>
        )}
        {saveError && <p className="text-sm text-alert">{saveError}</p>}
        {!isConnected && <p className="text-sm text-alert">Connect your wallet first.</p>}
      </div>

      {createdPolicyId && (
        <div className="card p-6 rise-3 mt-4 border-healthy">
          <p className="eyebrow text-healthy mb-2">Policy created</p>
          <p className="text-sm text-mute mb-2">
            Share this ID with your enrolled claimers, or use it on the next step to enroll them.
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="mono text-sm text-ink break-all bg-silver/60 rounded-lg px-3 py-2 flex-1 min-w-0">
              {createdPolicyId}
            </p>
            <button
              className="btn-ghost text-sm !py-2"
              onClick={() => {
                navigator.clipboard.writeText(createdPolicyId);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copied ✓" : "Copy"}
            </button>
          </div>
          <div className="flex gap-4 mt-4 text-sm">
            <Link href="/policies" className="text-act hover:underline font-medium">
              View in My Policies →
            </Link>
            <Link href="/enroll" className="text-act hover:underline font-medium">
              Enroll claimers →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="eyebrow block mb-2">{label}</label>
      {children}
    </div>
  );
}
