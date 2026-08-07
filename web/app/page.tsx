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
    <div>
      <Hero />
      <Mechanism />
      <EntryFork setRole={setRole} />
      <Proof />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Hero — the thesis, not a feature list.                           */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section className="hero-field -mx-6 px-6 pt-16 pb-24 md:pt-24 md:pb-32">
      <div className="mx-auto max-w-6xl grid lg:grid-cols-[1.1fr_0.9fr] gap-16 items-center">
        <div>
          <p className="eyebrow rise">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-alert mr-2 align-middle" />
            239M people needed humanitarian aid in 2026
          </p>
          <h1 className="rise-2 mt-6 font-display font-bold text-ink leading-[1.05] tracking-tight
                         text-5xl md:text-6xl lg:text-7xl">
            <span className="text-alert">Weeks</span> of paperwork.
            <br />
            <span className="text-healthy">Minutes</span> of relief.
          </h1>
          <p className="rise-3 mt-8 text-lg text-mute max-w-md leading-relaxed">
            Mascot verifies a disaster, scores the damage from a photo, and
            releases a capped USDC payout before the wait itself becomes
            the disaster.
          </p>
          <div className="rise-4 mt-9 flex items-center gap-4 flex-wrap">
            <a href="#start" className="btn text-base">See how it works</a>
            <span className="text-sm text-mute">No adjuster. No wait.</span>
          </div>
        </div>

        <div className="rise-4 flex justify-center lg:justify-end">
          <RelieClock />
        </div>
      </div>
    </section>
  );
}

/** The signature moment: a countdown ring that collapses from "weeks" (red,
 *  nearly full) to "minutes" (green, a sliver) in one continuous sweep. The
 *  label above it echoes the headline's own "Weeks / Minutes" contrast so
 *  the circle reads as the headline's payoff, not a floating decoration. */
function RelieClock() {
  return (
    <div className="clock-wrap">
      <p className="clock-caption">The same claim, timed</p>
      <div className="clock-stem" aria-hidden />
      <div className="clock" role="img" aria-label="A claims timeline collapsing from weeks to minutes">
        <div className="clock-tick" />
        <div className="clock-ring" />
        <div className="clock-face">
          <div className="clock-word">
            <span className="clock-word-weeks font-display font-bold text-ink text-4xl tracking-tight">
              Weeks
            </span>
            <span className="clock-word-minutes font-display font-bold text-ink text-4xl tracking-tight">
              Minutes
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Mechanism — how, in four beats, before the fork.                 */
/* ------------------------------------------------------------------ */

const STEPS = [
  { n: "01", label: "Verify", detail: "Independent oracles confirm the disaster is real.", color: "var(--alert)" },
  { n: "02", label: "Score", detail: "Vision model rates damage from a submitted photo.", color: "var(--act)" },
  { n: "03", label: "Anchor", detail: "Evidence is hashed and anchored on-chain — reuse-proof.", color: "var(--act)" },
  { n: "04", label: "Pay", detail: "A capped USDC payout releases from the provider's vault.", color: "var(--healthy)" },
];

function Mechanism() {
  return (
    <section id="start" className="py-16 md:py-20 scroll-mt-20">
      <p className="eyebrow rise text-center">How it works</p>
      <h2 className="rise-2 mt-3 font-display font-bold text-ink text-3xl md:text-4xl text-center tracking-tight">
        Four steps. No case worker required.
      </h2>

      <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10 relative">
        <div className="hidden md:block mech-line absolute top-6 left-[12.5%] right-[12.5%]" />
        {STEPS.map((s, i) => (
          <div key={s.n} className={`relative rise-${Math.min(i + 2, 6)} text-center md:text-left`}>
            <div
              className="mx-auto md:mx-0 w-12 h-12 rounded-full flex items-center justify-center
                         font-display font-bold text-white text-sm relative z-10 shadow-lg"
              style={{ background: s.color, boxShadow: `0 8px 20px -8px ${s.color}` }}
            >
              {s.n}
            </div>
            <h3 className="mt-4 font-display font-bold text-ink text-lg">{s.label}</h3>
            <p className="mt-1.5 text-sm text-mute leading-relaxed max-w-[22ch] mx-auto md:mx-0">
              {s.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Entry fork — the natural next step, not the opener.              */
/* ------------------------------------------------------------------ */

function EntryFork({ setRole }: { setRole: (r: "provider" | "claimer") => void }) {
  return (
    <section className="py-16 md:py-20">
      <p className="eyebrow rise text-center">Get started</p>
      <h2 className="rise-2 mt-3 font-display font-bold text-ink text-3xl md:text-4xl text-center tracking-tight">
        Which side are you on?
      </h2>

      <div className="mt-12 grid md:grid-cols-2 gap-6">
        <Link href="/provider" onClick={() => setRole("provider")}
          className="card rise-3 p-8 group hover:border-act transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="eyebrow">Fund & cover</span>
            <Arrow />
          </div>
          <h3 className="font-display font-bold text-ink text-3xl mb-2">I'm a provider</h3>
         <p className="text-[15px] text-mute leading-relaxed">
           NGOs, relief funds, government agencies, insurers, DAOs. Sign in with just
           your email — Circle creates a secure wallet for you, no MetaMask needed —
           then deploy and own your vault directly through it.
         </p>

          <p className="mt-4 text-sm font-semibold text-act">Get started with email →</p>
        </Link>

        <Link href="/claim" onClick={() => setRole("claimer")}
          className="card rise-4 p-8 group hover:border-alert transition-colors">
          <div className="flex items-center justify-between mb-4">
            <span className="eyebrow">Affected by a disaster</span>
            <Arrow />
          </div>
          <h3 className="font-display font-bold text-ink text-3xl mb-2">I'm a claimer</h3>
          <p className="text-[15px] text-mute leading-relaxed">
            File a claim with your ID and a photo of the damage. If the event is
            verified, a triage payout reaches you in minutes. No crypto wallet needed.
          </p>
          <p className="mt-4 text-sm font-semibold text-alert">File a claim →</p>
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Proof — reinforcement, not the whole page.                       */
/* ------------------------------------------------------------------ */

function Proof() {
  return (
    <section className="py-16 md:py-20 border-t border-line/70">
      <div className="grid md:grid-cols-3 gap-5">
        {[
          ["Self-custody vaults", "Each provider funds and controls their own vault. The agent operates within on-chain limits and can be revoked anytime.", "healthy"],
          ["Yield on idle reserve", "Deploy spare USDC into Circle USYC. Rules rebalance liquidity and yield as payouts draw the vault down.", "act"],
          ["Fraud-resistant", "Every claim is matched to a specific verified disaster event, not just a category. Photos and identities are anchored as hashes, reuse-proof, and only enrolled claimers can draw.", "alert"],
        ].map(([t, d, accent], i) => (
          <div key={t} className={`card rise-${Math.min(i + 2, 6)} p-6 border-t-2`}
            style={{ borderTopColor: `var(--${accent})` }}>
            <h3 className="font-display font-bold text-ink text-xl mb-2">{t}</h3>
            <p className="text-[15px] text-mute leading-relaxed">{d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Arrow() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-mute group-hover:text-act transition-colors">
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
