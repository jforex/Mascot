"use client";

import { useAccount, useReadContract } from "wagmi";
import { CONTRACTS, vaultAbi, USDC_DECIMALS } from "@/lib/contracts";
import { VaultGauge } from "../vault-gauge";
import { LegacyProviderBanner } from "../legacy-provider-banner";
import Link from "next/link";
import { formatUnits } from "viem";

export default function Dashboard() {
  const { isConnected } = useAccount();

  const { data: reserve } = useReadContract({
    address: CONTRACTS.vault, abi: vaultAbi, functionName: "usdcBalance",
  });
  const { data: deployAbove } = useReadContract({
    address: CONTRACTS.vault, abi: vaultAbi, functionName: "deployAboveBalance",
  });
  const { data: deployBps } = useReadContract({
    address: CONTRACTS.vault, abi: vaultAbi, functionName: "deployPercentBps",
  });
  const { data: redeemBelow } = useReadContract({
    address: CONTRACTS.vault, abi: vaultAbi, functionName: "redeemBelowBalance",
  });

  const reserveNum = reserve ? Number(formatUnits(reserve as bigint, USDC_DECIMALS)) : 0;
  const floorNum = redeemBelow ? Number(formatUnits(redeemBelow as bigint, USDC_DECIMALS)) : 0;
  const deployedPct = deployBps ? Number(deployBps) / 100 : 0;

  return (
    <div className="py-6 space-y-8">
      <LegacyProviderBanner />

      <div className="flex items-end justify-between">
        <div>
          <p className="eyebrow mb-2">Insurer console</p>
          <h1 className="font-display text-3xl font-bold text-soft">Vault overview</h1>
        </div>
        <div className="flex gap-3">
          <Link href="/vault" className="btn-ghost text-sm">Fund / rules</Link>
          <Link href="/policy" className="btn text-sm">New policy</Link>
        </div>
      </div>

      {!isConnected && (
        <div className="card p-5 text-mute text-sm">
          Connect your wallet to view live vault state. Figures below read from the
          demo vault on Arc testnet.
        </div>
      )}

      <VaultGauge reserveUsdc={reserveNum} deployedPct={deployedPct} floorUsdc={floorNum} />

      <div className="grid md:grid-cols-3 gap-5">
        <Stat label="Deploy above" value={`$${deployAbove ? Number(formatUnits(deployAbove as bigint, USDC_DECIMALS)).toLocaleString() : "—"}`} />
        <Stat label="Deploy share" value={`${deployedPct.toFixed(0)}%`} />
        <Stat label="Redeem below" value={`$${floorNum.toLocaleString()}`} />
      </div>

      <div className="card p-6">
        <p className="eyebrow mb-3">Next steps</p>
        <ol className="space-y-2 text-sm text-soft">
          <li>1 · Create a named policy — peril, region, identifier type.</li>
          <li>2 · Enroll your covered population via CSV.</li>
          <li>3 · Fund the vault and set yield rules.</li>
        </ol>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-5">
      <div className="eyebrow mb-1">{label}</div>
      <div className="mono text-xl text-soft">{value}</div>
    </div>
  );
}
