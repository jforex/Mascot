# Mascot

Emergency disaster-relief settlement layer, built on Circle infrastructure on Arc.

Mascot verifies a real disaster against independent agencies, scores actual damage from a submitted photo (or pays a whole enrolled region with no photo), anchors the evidence on-chain, and releases a capped USDC payout in minutes — not weeks. It's the fast emergency tranche, not final settlement.

**Live:** [mascot-jet.vercel.app](https://mascot-jet.vercel.app)
**Agent API:** `https://agent.nion-snooty.xyz`

---

## Why this exists

Disaster relief today is slow — weeks of loss assessment and paperwork before a single dollar reaches a victim. NGOs, relief funds, and parametric insurers already hold reserves for this; what's missing is fast, honest, provably-correct verification and release.

Mascot doesn't replace an organization's outreach or enrollment process — providers already know who they serve, through existing relationships, local partners, or government registries. Mascot picks up *after* that: verifying a real disaster happened, checking real damage where required, and paying the right person instantly, with an on-chain audit trail a donor or regulator can check.

## Who it's for

**Providers** — NGOs, relief funds, government agencies, insurers, DAOs, cooperatives. Anyone who already holds disaster-relief capital and wants to release it faster, with fraud resistance and a provable audit trail, without giving up custody.

**Claimers** — people affected by a verified disaster, enrolled by their provider. No crypto knowledge required — a wallet is created for them from their email.

## Two claim modes

- **Verified mode** — the claimer submits a damage photo, scored by a vision model. Payout scales with damage severity. Closes basis risk (the gap between "a disaster happened" and "you were actually harmed"). Best for insurers and paid parametric coverage.
- **Area mode** — no photo required. Once the peril is verified for the claimer's location, their full remaining cap pays out. Best for NGOs and relief funds that pay by presence in a disaster zone, not individual proof.

## How a claim is verified

Every verified claim is matched to a **specific, real disaster event** — not just "something happened recently nearby." The agent queries multiple independent, authoritative sources and anchors the winning event's ID and date alongside the claim:

- **USGS** — earthquakes (real-time, official US Geological Survey feed)
- **GDACS** — floods, cyclones, quakes, wildfires, droughts (UN-affiliated global disaster alert system)
- **NASA EONET** — wildfires and severe storms
- **Open-Meteo** — live wind/rainfall signal, used as a fallback when no catalogued event exists yet (fast-moving weather often outpaces disaster catalogs)

A claim only pays out if a real event is found within the filing window, or (for weather/flood, when no discrete event is catalogued yet) if live conditions cross a real severity threshold.

## Self-custody, not custodial

Each provider owns their own `MascotVault` contract. They deposit and withdraw freely, at any time, no permission needed. The agent is a **limited, revocable operator** on that vault — it can only:

1. Pay a verified claim, capped at that claimer's enrolled limit, and
2. Move funds to/from Circle's USYC within the rules the provider set.

The agent can never withdraw to an arbitrary address, exceed a claimer's cap, or touch funds beyond what the provider explicitly authorized. Providers can revoke the agent's authorization at any time, and can see its live authorization status and gas balance in their dashboard.

## Two ways to become a provider

- **Circle-native (recommended)** — sign up with just an email. Circle creates a wallet; that wallet deploys and owns a fresh vault via Circle's Smart Contract Platform. No browser wallet extension needed, ever.
- **Self-custody via MetaMask** — connect an existing wallet, which becomes the vault's owner directly. Kept available for providers who already manage funds on-chain.

## Circle infrastructure used

- **Circle Programmable Wallets (developer-controlled)** — the agent's operator wallet, which signs claim verification anchors and payouts.
- **Circle Programmable Wallets (user-controlled)** — claimer wallets, created from an email + PIN, no seed phrase or browser extension required. Claimers can view their balance and send funds directly from the app.
- **Circle Programmable Wallets (provider onboarding)** — providers can also sign up with just an email; Circle creates their wallet, which becomes the owner of a freshly deployed vault contract, deployed via Circle's Smart Contract Platform.
- **Circle Smart Contract Platform** — used to deploy `PolicyRegistry`, `ClaimAnchor`, and every `MascotVault` (demo and provider-created) without ever handling a raw private key.
- **USYC** — idle vault reserve can be deployed into Circle's tokenized yield product, with threshold rules that rebalance between liquidity and yield as claims draw the vault down.
- **x402 (Circle Gateway facilitator)** — the agent's oracle-verification endpoint is built with per-call USDC payment metering, so other agents can pay to consume verified disaster data. (Currently unmetered for demo purposes — the payment gate is implemented and can be re-enabled with one line.)

All settlement — payouts, yield, x402 metering — is in USDC, on Arc.

## Why Arc, not another chain

Disaster payouts have a specific requirement most chains weren't built for: money that must move instantly, cheaply, and predictably, to people who have never held crypto before. Arc is the only chain in the current stablecoin-L1 landscape purpose-built around exactly that constraint.

**Deterministic sub-second finality, not probabilistic confirmation.** Arc's Malachite consensus engine finalizes transactions in under a second — averaging ~0.5s across 150M+ testnet transactions. That's not a marginal speed bump; it's the difference between a claimant waiting seconds for their payout to be *irreversibly final* versus the multi-confirmation waiting game general-purpose chains impose. For a "minutes not weeks" product, deterministic finality is the whole premise, not a nice-to-have.

**USDC as native gas — no volatility, no bridging, no second asset to manage.** On Ethereum or Solana, a claimant's payout is in one asset and gas is paid in another — a volatile one. That's a real operational headache for a provider running relief operations: fees can spike unpredictably, and claimants (or providers) need to hold a second token just to transact. Arc eliminates that entirely — the same dollar-denominated asset a claimant receives is what pays for the transaction. Predictable dollar-based fees matter enormously when providers are budgeting relief-operations costs, not speculating on a chain's native token.

**One coherent Circle stack instead of bridges and third-party oracles.** Building disaster relief infrastructure on Ethereum or Solana would mean bridging USDC in, integrating a separate oracle network (Chainlink, which has no native disaster feeds — we verified this directly and built our own multi-agency integration instead), and managing wallet infrastructure with a different vendor than the settlement layer. Arc's direct integration with Circle's full-stack platform — Programmable Wallets, Smart Contract Platform, USYC, x402/Gateway — let us build self-custody provider vaults, embedded claimant wallets, contract deployment, and yield management on one stack, with one relationship, one compliance posture.

**Batched writes stay cheap and predictable at scale.** Every on-chain action in Mascot — enrolling a claimant, creating a policy, authorizing the claims agent, paying out a claim — costs real gas. We batch enrollment (`enrollBatch`) so a provider adding hundreds or thousands of claimants pays for one transaction, not one per person. Combined with Arc's dollar-denominated, predictable fee model, this is what makes enrolling a large covered population operationally viable — a provider can budget gas costs the same way they'd budget any other line item, rather than gambling on a volatile native token's price at the moment they need to enroll people.

**Regulator-oriented by design, not retrofitted.** Arc runs on a permissioned validator set aligned with the Principles for Financial Market Infrastructures (PFMI) on final settlement, and ships with opt-in configurable privacy for institutional compliance needs. Our buyers — NGOs, relief funds, insurers, government agencies — are institutions handling other people's money under real donor and regulatory scrutiny. A chain built for institutional-grade throughput and latency for high-value FX, payments, and capital markets, with 100+ institutions including BlackRock, Visa, and Deutsche Bank already testing on it, is a materially easier sell to that buyer than a general-purpose chain never designed for regulated financial use.


## Fraud resistance

- Claimer identifiers and damage photos are never stored on-chain directly — only their hashes, keeping PII private while making tampering detectable.
- A photo can never be reused across claims — the image hash is checked against every prior claim.
- Every verified claim is tied to a specific, real oracle event ID and date, not just a peril category — closing the gap between "a disaster happened nearby" and "this claim is legitimately connected to it."
- Per-claimer payout caps are enforced on-chain and can never be exceeded, even by the agent.

## Architecture

Mascot is three services working together: a set of on-chain contracts, a web app for providers and claimants, and a standalone agent that runs the verification-and-payout pipeline.

### Contracts — `contracts/`

Foundry project. Three contracts, deployed on Arc Testnet:

| File | Role |
|---|---|
| `src/MascotVault.sol` | Self-custody vault. Capped payouts, yield rules, `withdrawTo` |
| `src/PolicyRegistry.sol` | Named policies, CSV-enrolled claimants, per-claimer caps |
| `src/ClaimAnchor.sol` | On-chain evidence anchor — reuse-proof fraud checks |
| `src/Interfaces.sol` | Shared interfaces |
| `script/Deploy.s.sol` | Deploy script |

### Web app — `web/`

Next.js. Three surfaces, each with its own auth model:

**Provider — legacy flow** (MetaMask)
`app/dashboard/`, `app/policy/`, `app/enroll/`, `app/vault/`, `app/policies/`

**Provider — Circle-native flow** (email → Circle wallet, no browser extension)
`app/provider/`

**Claimant flow** (Circle embedded wallet)
`app/claim/`

Shared code lives in `web/lib/`.

### Agent — `agent/`

Standalone Node service. The verification-and-payout engine, independent of the web app.

| Path | Role |
|---|---|
| `src/oracles/` | USGS, GDACS, EONET, Open-Meteo + verification orchestrator |
| `src/vision/` | Damage scoring (Groq vision) |
| `src/storage/` | IPFS upload (Pinata) + off-chain indexes (policies, modes, events) |
| `src/chain/` | Circle wallet signing + on-chain reads |
| `src/pipeline.ts` | The full claim pipeline, tying the above together |
| `src/server.ts` | Express API |

### Shared — `shared/`

Cross-cutting constants: Arc chain config, deployed contract addresses.

### How they talk to each other

```
Provider (browser)  ──┐
                       ├──▶  web/  ──▶  Circle Wallets API  ──▶  Arc (contracts)
Claimant (browser)  ──┘

Claimant submits a claim
        │
        ▼
   web/app/claim  ──▶  agent/server.ts  ──▶  pipeline.ts
                                                 │
                        ┌────────────┬───────────┼────────────┐
                        ▼            ▼           ▼            ▼
                    oracles/     vision/     storage/       chain/
                  (verify peril) (score dmg) (IPFS + index) (anchor + pay on Arc)
```

## Deployed contracts — Arc Testnet (verified on Arcscan)

| Contract | Address | Purpose |
|---|---|---|
| PolicyRegistry | `0xDE803356caE801696b2B3b8882562B889C744522` | Named policies, CSV-enrolled claimants, per-claimer caps |
| ClaimAnchor | `0xBc11741d0B160987c6D7D130f8CAB82dc76DA0e0` | On-chain evidence anchor — fraud-resistance and audit trail |
| MascotVault (demo) | `0xafb9eE2C1206f6351B65dACeA737d230C3a61c64` | Insurer-owned reserve, capped payouts, USYC yield |

Every provider who signs up (either flow) gets their own additional `MascotVault` instance, deployed from the same contract code.

Token/protocol addresses:
- USDC (ERC-20, 6 decimals): `0x3600000000000000000000000000000000000000`
- USYC token: `0xe9185F0c5F296Ed1797AaE4238D26CCaBEadb86C`
- USYC Teller: `0x9fdF14c5B14173D74C08Af27AebFf39240dC105A`

## Running locally

Requires two servers running simultaneously.

### 1. Contracts (only needed if redeploying)

```bash
cd contracts
forge install foundry-rs/forge-std
forge build
```

### 2. Agent

```bash
cd agent
npm install
cp .env.example .env   # fill in Circle keys, contract addresses, Groq, Pinata
npm run dev            # http://localhost:8787
```

### 3. Web app

```bash
cd web
npm install
cp .env.local.example .env.local   # fill in Circle API key + App ID
npm run dev            # http://localhost:3000
```

Point the web app at your local agent with `NEXT_PUBLIC_AGENT_URL=http://localhost:8787` in `.env.local`.

## Status

- [x] Contracts written, deployed, and verified on Arc Testnet
- [x] Legacy provider flow (MetaMask) — policy creation, CSV enrollment, vault funding/withdrawal, yield rules
- [x] Circle-native provider flow — email → Circle wallet → self-serve vault deployment, fund/withdraw/send, agent authorization with live status
- [x] Claimer flow — email → Circle embedded wallet → file claim, no crypto app needed
- [x] Full pipeline proven live, repeatedly: real oracle verification (USGS/GDACS/EONET/Open-Meteo) → real vision damage scoring → IPFS evidence upload → on-chain anchor → real USDC payout, via both legacy and Circle-native provider vaults
- [x] Two claim modes (verified/area) shipped and proven live
- [x] Event-anchored verification (claims tied to a specific matched disaster event, not just a peril category)
- [x] Claimer in-app wallet balance + send
- [x] Provider vault dashboard — live agent gas balance, authorization status, authorize/revoke
- [x] Deployed: web app on Vercel, agent on a VPS behind nginx + Let's Encrypt
- [ ] USYC allowlisting (pending Circle approval)
- [ ] Fiat off-ramp for claimer wallets (on-chain send is live; bank off-ramp is a roadmap item)
- [ ] "My Policies" view for the Circle-native provider flow (exists for the legacy flow only)
