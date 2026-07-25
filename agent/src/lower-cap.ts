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
const vault = process.env.VAULT_ADDRESS!;

const policyId = keccak256(toBytes(`${vault}:test-policy:1`));
const idHash = keccak256(toBytes("test-claimer-001"));
const NEW_CAP = parseUnits("20", 6);
const batchHash = keccak256(toBytes("TEST-CLAIMER-001=20"));

const res = await client.createContractExecutionTransaction({
  walletId, contractAddress: registry,
  abiFunctionSignature: "enrollBatch(bytes32,bytes32[],uint256[],bytes32)",
  abiParameters: [policyId, [idHash], [NEW_CAP.toString()], batchHash],
  fee: { type: "level", config: { feeLevel: "MEDIUM" } } as any,
  idempotencyKey: randomUUID(),
} as any);
console.log("lower cap tx:", res.data?.id);