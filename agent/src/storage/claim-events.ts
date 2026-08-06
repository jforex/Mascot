// Off-chain index of which specific oracle event justified each paid claim,
// extending the same pattern as policy-modes.ts / policies.ts.
//
// Why off-chain: ClaimAnchor.sol's ClaimRecord struct has no field for event
// source/id/date — only `perilVerified: bool`. Adding one means redeploying,
// which carries the same risk flagged for PolicyRegistry's mode field: this
// contract is already live on Arc testnet with anchored claims against it,
// and a redeploy this close to submission isn't worth the risk for a field
// that's purely informational (it doesn't gate payment logic on-chain; the
// gating already happened off-chain in the pipeline before payClaim/anchorClaim
// were ever called). So the matched event is recorded here, keyed by the same
// claimRef already used on-chain, giving any claimRef a lookup path to "which
// event justified this" without touching the deployed contract.
import { readFile, writeFile } from "fs/promises";
import { fileURLToPath } from "url";
import path from "path";
import type { MatchedEvent } from "../oracles/types.js";

export interface ClaimEventRecord extends MatchedEvent {
  claimRef: string;
  policyId: string;
  identifierHash: string;
  recordedAt: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.join(__dirname, "..", "..", "data", "claim-events.json");

async function readStore(): Promise<Record<string, ClaimEventRecord>> {
  try {
    return JSON.parse(await readFile(STORE_PATH, "utf-8"));
  } catch {
    return {};
  }
}

export async function recordClaimEvent(args: {
  claimRef: string;
  policyId: string;
  identifierHash: string;
  matchedEvent: MatchedEvent;
}): Promise<void> {
  const store = await readStore();
  const key = args.claimRef.toLowerCase();
  store[key] = {
    ...args.matchedEvent,
    claimRef: key,
    policyId: args.policyId.toLowerCase(),
    identifierHash: args.identifierHash.toLowerCase(),
    recordedAt: new Date().toISOString(),
  };
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2));
}

export async function getClaimEvent(claimRef: string): Promise<ClaimEventRecord | null> {
  const store = await readStore();
  return store[claimRef.toLowerCase()] ?? null;
}
