"use client";

import { useState } from "react";
import { useAccount, useWriteContract } from "wagmi";
import { CONTRACTS, policyRegistryAbi } from "@/lib/contracts";
import { makePolicyId, hashIdentifierType } from "@/lib/hash";

const PERILS = ["flood", "wildfire", "earthquake", "weather"];
const ORG_TYPES = ["NGO", "Gov agency", "Insurer", "DAO", "Cooperative"];

export default function NewPolicy() {
  const { address, isConnected } = useAccount();
  const { writeContract, isPending, data: txHash } = useWriteContract();

  const [name, setName] = useState("");
  const [region, setRegion] = useState("");
  const [perils, setPerils] = useState<string[]>([]);
  const [idType, setIdType] = useState("national_id");
  const [orgType, setOrgType] = useState("NGO");

  function togglePeril(p: string) {
    setPerils((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
  }

  function submit() {
    if (!address) return;
    const policyId = makePolicyId(address, name, Date.now());
    // orgType is provider metadata — stored off-chain later; peril string carries coverage.
    writeContract({
      address: CONTRACTS.policyRegistry,
      abi: policyRegistryAbi,
      functionName: "createPolicy",
      args: [policyId, CONTRACTS.vault, name, perils.join(","), region, hashIdentifierType(idType)],
    });
  }

  const ready = isConnected && name && region && perils.length > 0;

  return (
    <div className="py-6 max-w-2xl">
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

        <button className="btn w-full" disabled={!ready || isPending} onClick={submit}>
          {isPending ? "Confirm in wallet…" : "Create policy"}
        </button>

        {txHash && (
          <p className="text-sm font-semibold text-healthy">
            Submitted · <span className="mono">{txHash.slice(0, 10)}…</span>
          </p>
        )}
        {!isConnected && <p className="text-sm text-alert">Connect your wallet first.</p>}
      </div>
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
