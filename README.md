# Mascot

Emergency disaster-triage insurance on Arc. Insurer-funded, USDC settlement.
Fast triage payout — not final settlement.

## What it does

- Insurers create named policies, fund a **self-custody vault contract**, enroll
  claimers via CSV (identifier hashes anchored on-chain), and set yield rules.
- Claimers file a claim (identifier + location + damage photo). The **agent**
  verifies the peril across oracles, scores damage from the photo (Claude vision),
  anchors evidence on-chain (image hash = reuse-proof), and pays a capped USDC
  triage payout from the insurer's vault.
- Idle reserve earns yield via Circle **USYC**; the agent rebalances between
  liquidity and yield within the insurer's on-chain rules.
- The agent's peril-verification is also a paid **x402** service for other agents.

## Self-custody model

Each insurer owns their own `MascotVault` contract. They deposit/withdraw freely.
The agent is a **limited operator**: it can only pay verified claims (capped
per-claimer) and move funds to/from USYC within the insurer's rules. The insurer
can revoke the agent at any time. No shared pool — funds are never commingled.

## Layout

```
mascot/
├── contracts/          Foundry — vault, policy registry, claim anchor
│   ├── src/
│   │   ├── Interfaces.sol
│   │   ├── MascotVault.sol
│   │   ├── PolicyRegistry.sol
│   │   └── ClaimAnchor.sol
│   └── script/Deploy.s.sol
├── web/                Next.js — insurer dashboard + claimer portal (wagmi self-custody)
│   ├── app/
│   ├── lib/
│   └── agent/          verification + rebalancing loop
├── shared/arc.ts       Arc testnet constants + addresses
└── .env.example
```

## Arc testnet addresses (already filled)

- USDC (ERC-20, 6 decimals): `0x3600000000000000000000000000000000000000`
- USYC token: `0xe9185F0c5F296Ed1797AaE4238D26CCaBEadb86C`
- USYC Teller: `0x9fdF14c5B14173D74C08Af27AebFf39240dC105A`

## Run (on your Mac)

### 1. Contracts

```bash
cd contracts
forge install foundry-rs/forge-std
cp ../.env.example ../.env      # fill DEPLOYER_PRIVATE_KEY, ARC_TESTNET_RPC, AGENT_ADDRESS
forge build
forge script script/Deploy.s.sol --rpc-url arc_testnet --broadcast
```

Copy the printed addresses into `.env` (`POLICY_REGISTRY_ADDRESS`, `CLAIM_ANCHOR_ADDRESS`)
and the vault address for the demo insurer.

### 2. Web + agent

Scaffolded next (Next.js + wagmi). See `web/`.

## Status

- [x] Contracts written (vault, registry, anchor)
- [ ] Deploy to Arc testnet
- [ ] Next.js app + wallet connect
- [ ] Agent loop (verify → score → anchor → pay)
- [ ] x402 endpoints
- [ ] USYC allowlist (ticket submitted, 24–48h)
