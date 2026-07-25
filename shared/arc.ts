// Arc Testnet constants — single source of truth for web + agent.
// Source: https://docs.arc.io/arc/references/contract-addresses (Arc Testnet)

export const ARC_TESTNET = {
  chainId: 5042002,
  name: "Arc Testnet",
  explorer: "https://testnet.arcscan.app",
  // RPC comes from env (ARC_TESTNET_RPC) — not hardcoded.
} as const;

// On Arc, ALWAYS use the ERC-20 interface for USDC (6 decimals),
// never the 18-decimal native gas interface.
export const USDC_DECIMALS = 6;

export const ADDRESSES = {
  usdc: "0x3600000000000000000000000000000000000000",
  usyc: "0xe9185F0c5F296Ed1797AaE4238D26CCaBEadb86C",
  usycTeller: "0x9fdF14c5B14173D74C08Af27AebFf39240dC105A",
  usycEntitlements: "0xcc205224862c7641930c87679e98999d23c26113",
  // Mascot contracts — filled after deploy:
  policyRegistry: process.env.NEXT_PUBLIC_POLICY_REGISTRY_ADDRESS ?? "",
  claimAnchor: process.env.NEXT_PUBLIC_CLAIM_ANCHOR_ADDRESS ?? "",
} as const;
