// The claim pipeline — Nion's pattern, end to end:
// verify identity -> verify peril (real oracles) -> score damage (vision) ->
// anchor evidence on-chain -> pay capped triage payout.
import { parseUnits } from "viem";
import { verifyPeril } from "./oracles/verify.js";
import { Peril, Coords } from "./oracles/types.js";
import { scoreDamage, PAYOUT_THRESHOLD } from "./vision/score.js";
import { uploadImage } from "./storage/ipfs.js";
import {
  hashIdentifier, isEnrolled, capOf, isImageUsed,
  anchorClaim, payClaim, makeClaimRef,
} from "./chain/mascot.js";

const USDC_DECIMALS = 6;

export interface ClaimInput {
  policyId: `0x${string}`;
  identifier: string;      // raw claimer ID
  peril: Peril;
  coords: Coords;
  claimer: `0x${string}`;  // payout recipient (Circle embedded wallet address)
  imageBytes: Buffer;
  imageMime: string;
}

export interface ClaimOutcome {
  ok: boolean;
  stage: string;
  reason?: string;
  verification?: any;
  damage?: any;
  cid?: string;
  imageHash?: string;
  payout?: string;
  anchorTx?: string;
  payoutTx?: string;
}

// The triage payout formula: scale the claimer's cap by damage severity,
// but never exceed their remaining cap. (Emergency tranche, not final settlement.)
function computePayout(cap: bigint, damageScore: number): bigint {
  const pct = BigInt(Math.min(100, damageScore));
  return (cap * pct) / 100n;
}

export async function runClaim(input: ClaimInput): Promise<ClaimOutcome> {
  const idHash = hashIdentifier(input.identifier);

  // 1. Identity — must be enrolled on this policy.
  if (!(await isEnrolled(input.policyId, idHash))) {
    return { ok: false, stage: "identity", reason: "Identifier not enrolled on this policy" };
  }
  const cap = await capOf(input.policyId, idHash);
  if (cap === 0n) {
    return { ok: false, stage: "identity", reason: "No coverage cap for this claimer" };
  }

  // 2. Peril — real multi-oracle verification.
  const verification = await verifyPeril(input.peril, input.coords);
  if (!verification.verified) {
    return { ok: false, stage: "peril", reason: "No active disaster verified at location", verification };
  }

  // 3. Damage — vision score from the photo.
  const damage = await scoreDamage(input.imageBytes.toString("base64"), input.imageMime, input.peril);
  if (!damage.aboveThreshold) {
    return { ok: false, stage: "damage", reason: `Damage below threshold (${damage.score} < ${PAYOUT_THRESHOLD})`, verification, damage };
  }

  // 4. Store photo on IPFS + compute reuse-proof hash.
  const stored = await uploadImage(input.imageBytes, "claim.jpg");
  if (await isImageUsed(stored.imageHash)) {
    return { ok: false, stage: "fraud", reason: "This photo has already been used in a claim", imageHash: stored.imageHash };
  }

  // 5. Compute payout and anchor evidence on-chain.
  const payout = computePayout(cap, damage.score);
  const claimRef = makeClaimRef(input.policyId, idHash, stored.imageHash);

  const anchorTx = await anchorClaim({
    claimRef, policyId: input.policyId, identifierHash: idHash,
    imageHash: stored.imageHash, perilVerified: true,
    damageScore: damage.score, payout, claimer: input.claimer,
  });

  // 6. Pay the capped triage payout from the vault.
  const payoutTx = await payClaim({
    policyId: input.policyId, identifierHash: idHash, claimer: input.claimer,
    amount: payout, perClaimerCap: cap, claimRef,
  });

  return {
    ok: true,
    stage: "paid",
    verification,
    damage,
    cid: stored.cid,
    imageHash: stored.imageHash,
    payout: (Number(payout) / 10 ** USDC_DECIMALS).toString(),
    anchorTx,
    payoutTx,
  };
}
