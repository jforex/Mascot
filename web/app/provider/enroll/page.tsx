"use client";

// Circle-native equivalent of app/enroll/page.tsx. enrollBatch only needs
// the caller to be the policy's insurer (PolicyRegistry.sol checks
// p.insurer != msg.sender) — no vault lookup needed here, unlike the policy
// and vault pages.
import { useState } from "react";
import Link from "next/link";
import { useProviderWallet } from "@/lib/useProviderWallet";
import { CONTRACTS } from "@/lib/contracts";
import { hashIdentifier, hashBatch } from "@/lib/hash";

type Row = { id: string; cap: string };
const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";
const USDC_DECIMALS = 6;

export default function ProviderEnroll() {
  const { stage, email, setEmail, status, startLogin, executeContract } = useProviderWallet();
  const [policyId, setPolicyId] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [rosterSaveError, setRosterSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [txError, setTxError] = useState("");
  const [enrolledCount, setEnrolledCount] = useState(0);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result);
        const lines = text.split(/\r?\n/).filter((l) => l.trim());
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
    // Circle's abiParameters take decimal strings directly (not raw-unit
    // integers) for uint256 in this SDK's contract-execution path — mirror
    // the exact integer string a parseUnits() call would produce so the
    // on-chain effect matches the wagmi flow exactly.
    const identifierHashes = rows.map((r) => hashIdentifier(r.id));
    const caps = rows.map((r) => String(BigInt(Math.round(Number(r.cap) * 10 ** USDC_DECIMALS))));
    const batchHash = hashBatch(rows);

    setBusy(true);
    setTxHash(null);
    setTxError("");
    setRosterSaveError("");
    try {
      const tx = await executeContract({
        contractAddress: CONTRACTS.policyRegistry,
        abiFunctionSignature: "enrollBatch(bytes32,bytes32[],uint256[],bytes32)",
        abiParameters: [policyId, identifierHashes, caps, batchHash],
      });
      setTxHash(tx ?? null);
      setEnrolledCount(rows.length);
    } catch (e: any) {
      setTxError(e.message);
      setBusy(false);
      return;
    }

    // Off-chain roster save (for "My Policies"/claimer lookup) is best-effort
    // and reported separately — the on-chain enrollment above already
    // succeeded regardless of whether this step fails.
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
      setRosterSaveError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="py-6 max-w-2xl">
      <p className="eyebrow mb-2">Provider portal</p>
      <h1 className="font-display text-3xl font-bold text-soft mb-6">Enroll claimers</h1>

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

      {stage === "ready" && (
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
            disabled={!policyId || rows.length === 0 || busy}
            onClick={submit}>
            {busy ? "Confirm with your PIN…" : `Enroll ${rows.length || ""} claimers`}
          </button>

          {txHash && (
            <div className="card p-4 space-y-2 border-healthy">
              <p className="text-sm font-semibold text-healthy">
                ✓ {enrolledCount} claimer{enrolledCount === 1 ? "" : "s"} enrolled
              </p>
              <a className="text-act hover:underline text-sm block" href={`https://testnet.arcscan.app/tx/${txHash}`}
                target="_blank" rel="noopener noreferrer">
                View transaction on Arcscan →
              </a>
              <Link href="/provider/vault" className="text-act hover:underline font-medium text-sm block">
                Back to your vault →
              </Link>
            </div>
          )}
          {txError && (
            <p className="text-sm text-alert">Enrollment failed: {txError}</p>
          )}
          {rosterSaveError && (
            <p className="text-sm text-alert">
              Enrolled on-chain, but saving the roster for lookup failed: {rosterSaveError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
