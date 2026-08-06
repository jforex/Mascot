import "dotenv/config";
import { initiateDeveloperControlledWalletsClient } from "@circle-fin/developer-controlled-wallets";
import { keccak256, toBytes, parseUnits } from "viem";
import { randomUUID } from "node:crypto";

const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY!,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET!,
});
const walletId = process.env.CIRCLE_WALLET_ID!;
const registry = process.env.POLICY_REGISTRY_ADDRESS!;

const policyId = "0xe045a13c3ad074ee7231ad8e6450c6aec846be49c292251c532bcdefac1c1222";
const idHash = keccak256(toBytes("ui-event-test-001"));
const CAP = parseUnits("20", 6);
const batchHash = keccak256(toBytes("UI-EVENT-TEST-001=20"));

const res = await client.createContractExecutionTransaction({
  walletId, contractAddress: registry,
  abiFunctionSignature: "enrollBatch(bytes32,bytes32[],uint256[],bytes32)",
  abiParameters: [policyId, [idHash], [CAP.toString()], batchHash],
  fee: { type: "level", config: { feeLevel: "MEDIUM" } } as any,
  idempotencyKey: randomUUID(),
} as any);
console.log("enroll ui-test tx:", res.data?.id);