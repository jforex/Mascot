// The claim pipeline — Nion's pattern, end to end:
// verify identity -> verify peril (real oracles) -> [verified mode: score damage,
// anchor evidence] -> pay a triage payout.
//
// Two modes (off-chain flag — see storage/policy-modes.ts):
//  - "verified": photo required. Damage-scored, evidence anchored on-chain,
//    payout scaled by severity. This is the pipeline as it always worked.
//  - "area": no photo. Once the peril is verified for the claimer's location
//    and they're enrolled, everyone pays out — vision scoring, image hashing,
//    and anchoring are all skipped since there's no photo to score or anchor.
//    Payout is the claimer's full remaining cap, paid flat.
import { parseUnits } from "viem";
import { verifyPeril } from "./oracles/verify.js";
import { Peril, Coords, MatchedEvent, FILING_WINDOW_DAYS } from "./oracles/types.js";
import { scoreDamage, PAYOUT_THRESHOLD } from "./vision/score.js";
import { uploadImage } from "./storage/ipfs.js";
import { ClaimMode } from "./storage/policy-modes.js";
import { recordClaimEvent } from "./storage/claim-events.js";
import {
  hashIdentifier, isEnrolled, capOf, isImageUsed,
  anchorClaim, payClaim, makeClaimRef, getPolicyVault,
} from "./chain/mascot.js";

const USDC_DECIMALS = 6;

export interface ClaimInput {
  policyId: `0x${string}`;
  identifier: string;      // raw claimer ID
  peril: Peril;
  coords: Coords;
  claimer: `0x${string}`;  // payout recipient (Circle embedded wallet address)
  imageBytes?: Buffer;     // verified mode only
  imageMime: string;
  mode: ClaimMode;
}

export interface ClaimOutcome {
  ok: boolean;
  stage: string;
  reason?: string;
  mode?: ClaimMode;
  verification?: any;
  matchedEvent?: MatchedEvent | null; // the specific event this claim anchors to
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
    return { ok: false, stage: "identity", reason: "Identifier not enrolled on this policy", mode: input.mode };
  }
  const cap = await capOf(input.policyId, idHash);
  if (cap === 0n) {
    return { ok: false, stage: "identity", reason: "No coverage cap for this claimer", mode: input.mode };
  }
  const vault = await getPolicyVault(input.policyId);

  // 2. Peril — real multi-oracle verification. Same for both modes.
  const verification = await verifyPeril(input.peril, input.coords);
  if (!verification.verified) {
    return { ok: false, stage: "peril", reason: "No active disaster verified at location", verification, mode: input.mode };
  }

  // 2b. Anchor to a specific event, not just "something recent nearby". When a
  // source gave us a real event id+date, the claim must fall within
  // FILING_WINDOW_DAYS of THAT event's own date — closes the gap where
  // unrelated pre-existing damage rides along on a real-but-unrelated nearby
  // disaster. When nothing has a discrete event identity (Open-Meteo-only
  // matches on flood/weather), fall back to the unchanged consensus check
  // above — Open-Meteo is a live signal, not a dated catalogue, so there's no
  // specific date to hold it to.
  if (verification.matchedEvent && !verification.withinFilingWindow) {
    return {
      ok: false,
      stage: "peril",
      reason: `Matched event (${verification.matchedEvent.source} #${verification.matchedEvent.eventId}, ${verification.matchedEvent.eventDate}) is outside the ${FILING_WINDOW_DAYS}-day filing window`,
      verification,
      matchedEvent: verification.matchedEvent,
      mode: input.mode,
    };
  }

  if (input.mode === "area") {
    // Area mode: no photo, no damage score, no anchor — peril + enrollment
    // is the whole bar. Pay the claimer's full remaining cap in one shot.
    const claimRef = makeClaimRef(input.policyId, idHash, "0x" + "0".repeat(64));
    const payoutTx = await payClaim({
      vault, policyId: input.policyId, identifierHash: idHash, claimer: input.claimer,
      amount: cap, perClaimerCap: cap, claimRef,
    });
    if (verification.matchedEvent) {
      await recordClaimEvent({
        claimRef, policyId: input.policyId, identifierHash: idHash,
        matchedEvent: verification.matchedEvent,
      });
    }
    return {
      ok: true,
      stage: "paid",
      mode: "area",
      verification,
      matchedEvent: verification.matchedEvent,
      payout: (Number(cap) / 10 ** USDC_DECIMALS).toString(),
      payoutTx,
    };
  }

  // --- Verified mode (unchanged) ---
  if (!input.imageBytes) {
    return { ok: false, stage: "damage", reason: "This policy requires a damage photo", mode: "verified" };
  }

  // 3. Damage — vision score from the photo.
  const damage = await scoreDamage(input.imageBytes.toString("base64"), input.imageMime, input.peril);
  if (!damage.aboveThreshold) {
    return { ok: false, stage: "damage", reason: `Damage below threshold (${damage.score} < ${PAYOUT_THRESHOLD})`, verification, damage, mode: "verified" };
  }

  // 4. Store photo on IPFS + compute reuse-proof hash.
  const stored = await uploadImage(input.imageBytes, "claim.jpg");
  if (await isImageUsed(stored.imageHash)) {
    return { ok: false, stage: "fraud", reason: "This photo has already been used in a claim", imageHash: stored.imageHash, mode: "verified" };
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
    vault, policyId: input.policyId, identifierHash: idHash, claimer: input.claimer,
    amount: payout, perClaimerCap: cap, claimRef,
  });

  if (verification.matchedEvent) {
    await recordClaimEvent({
      claimRef, policyId: input.policyId, identifierHash: idHash,
      matchedEvent: verification.matchedEvent,
    });
  }

  return {
    ok: true,
    stage: "paid",
    mode: "verified",
    verification,
    matchedEvent: verification.matchedEvent,
    damage,
    cid: stored.cid,
    imageHash: stored.imageHash,
    payout: (Number(payout) / 10 ** USDC_DECIMALS).toString(),
    anchorTx,
    payoutTx,
  };
}
