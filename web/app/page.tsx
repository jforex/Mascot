"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRole } from "./role-context";

export default function Home() {
  const { setRole, clearRole } = useRole();

  // The landing is the role fork, so reaching it resets the choice — a direct
  // visit to "/" shouldn't keep showing the previous role's tabs.
  useEffect(() => {
    clearRole();
  }, [clearRole]);

  return (
    <div className="py-12">
      <p className="eyebrow mb-5 rise">Emergency triage · Arc · USDC settlement</p>
      <h1 className="rise font-display font-bold text-ink leading-[0.98] tracking-tight
                     text-6xl md:text-8xl max-w-4xl">
        Relief in <span className="text-act">minutes</span>,
        <br />not weeks.
      </h1>
      <p className="rise-2 mt-7 text-xl text-mute max-w-2xl leading-relaxed">
        Mascot verifies a disaster across independent oracles, scores damage from a
        photo, anchors evidence on-chain, and releases a capped USDC triage payout
        from a provider's own vault.
      </p>

      <div className="mt-14 grid md:grid-cols-2 gap-6">
        <Link href="/dashboard" onClick={() => setRole("provider")}
          className="card rise-2 p-8 group hover:border-act transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="eyebrow">Fund & cover</span>
            <Arrow />
          </div>
          <h2 className="font-display font-bold text-ink text-3xl mb-2">I'm a provider</h2>
          <p className="text-[15px] text-mute leading-relaxed">
            NGOs, relief funds, government agencies, insurers, DAOs. Fund a vault,
            create policies, enroll the people you cover, earn yield on idle reserve.
          </p>
          <p className="mt-4 text-sm font-semibold text-act">Connect wallet →</p>
        </Link>

        <Link href="/claim" onClick={() => setRole("claimer")}
          className="card rise-3 p-8 group hover:border-act transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="eyebrow">Affected by a disaster</span>
            <Arrow />
          </div>
          <h2 className="font-display font-bold text-ink text-3xl mb-2">I'm a claimer</h2>
          <p className="text-[15px] text-mute leading-relaxed">
            File a claim with your ID and a photo of the damage. If the event is
            verified, a triage payout reaches you in minutes — no crypto wallet needed.
          </p>
          <p className="mt-4 text-sm font-semibold text-act">File a claim →</p>
        </Link>
      </div>

      <div className="mt-16 grid md:grid-cols-3 gap-5">
        {[
          ["Self-custody vaults", "Each provider funds and controls their own vault. The agent operates within on-chain limits and can be revoked anytime.", "rise-2"],
          ["Yield on idle reserve", "Deploy spare USDC into Circle USYC. Rules rebalance liquidity and yield as payouts draw the vault down.", "rise-3"],
          ["Fraud-resistant", "Photos and identities are anchored as hashes — reuse-proof, and only enrolled claimers can draw.", "rise-4"],
        ].map(([t, d, cls]) => (
          <div key={t} className={`card p-6 ${cls}`}>
            <h3 className="font-display font-bold text-ink text-xl mb-2">{t}</h3>
            <p className="text-[15px] text-mute leading-relaxed">{d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Arrow() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-mute group-hover:text-act transition-colors">
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
