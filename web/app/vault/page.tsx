"use client";

import { useState } from "react";
import { useAccount, useWriteContract } from "wagmi";
import { parseUnits } from "viem";
import { LegacyProviderBanner } from "../legacy-provider-banner";
import { CONTRACTS, vaultAbi, erc20Abi, USDC_DECIMALS } from "@/lib/contracts";

export default function VaultPage() {
  const { isConnected } = useAccount();
  const { writeContract, isPending } = useWriteContract();

  const [amount, setAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [deployAbove, setDeployAbove] = useState("");
  const [deployPct, setDeployPct] = useState("");
  const [redeemBelow, setRedeemBelow] = useState("");
  const [redeemTo, setRedeemTo] = useState("");

  function approve() {
    if (!amount) return;
    writeContract({
      address: CONTRACTS.usdc, abi: erc20Abi, functionName: "approve",
      args: [CONTRACTS.vault, parseUnits(amount, USDC_DECIMALS)],
    });
  }
  function deposit() {
    if (!amount) return;
    writeContract({
      address: CONTRACTS.vault, abi: vaultAbi, functionName: "deposit",
      args: [parseUnits(amount, USDC_DECIMALS)],
    });
  }
  function withdraw() {
    if (!withdrawAmount) return;
    writeContract({
      address: CONTRACTS.vault, abi: vaultAbi, functionName: "withdraw",
      args: [parseUnits(withdrawAmount, USDC_DECIMALS)],
    });
  }
  function saveRules() {
    writeContract({
      address: CONTRACTS.vault, abi: vaultAbi, functionName: "setRules",
      args: [
        parseUnits(deployAbove || "0", USDC_DECIMALS),
        Math.round(Number(deployPct || "0") * 100), // % -> bps
        parseUnits(redeemBelow || "0", USDC_DECIMALS),
        parseUnits(redeemTo || "0", USDC_DECIMALS),
      ],
    });
  }

  return (
    <div className="py-6 max-w-2xl space-y-8">
      <LegacyProviderBanner />

      <div>
        <p className="eyebrow mb-2">Step 3</p>
        <h1 className="font-display text-3xl font-bold text-soft">Fund vault & set rules</h1>
      </div>

      <div className="card p-6 space-y-4">
        <p className="eyebrow">Fund reserve</p>
        <input className="field mono" value={amount} onChange={(e) => setAmount(e.target.value)}
          placeholder="USDC amount" />
        <div className="flex gap-3">
          <button className="btn-ghost flex-1" disabled={!isConnected || isPending} onClick={approve}>
            1 · Approve
          </button>
          <button className="btn flex-1" disabled={!isConnected || isPending} onClick={deposit}>
            2 · Deposit
          </button>
        </div>
        <p className="text-xs text-mute">
          Approve lets the vault pull your USDC; deposit moves it in. You can withdraw
          any time — the vault is yours.
        </p>
      </div>

      <div className="card p-6 space-y-4">
        <p className="eyebrow">Withdraw</p>
        <input className="field mono" value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)}
          placeholder="USDC amount" />
        <button className="btn w-full" disabled={!isConnected || isPending || !withdrawAmount} onClick={withdraw}>
          {isPending ? "Confirm in wallet…" : "Withdraw"}
        </button>
        <p className="text-xs text-mute">
          Pulls USDC straight back to your wallet — no approval step needed, since
          it's leaving the vault, not entering it.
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
        <button className="btn w-full" disabled={!isConnected || isPending} onClick={saveRules}>
          {isPending ? "Confirm in wallet…" : "Save rules"}
        </button>
        <p className="text-xs text-mute">
          The agent deploys idle USDC into USYC when flush and redeems back when
          payouts draw the reserve down — keeping the vault solvent.
        </p>
      </div>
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
