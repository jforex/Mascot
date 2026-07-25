import "dotenv/config";
import { initiateDeveloperControlledWalletsClient } from "@circle-fin/developer-controlled-wallets";
import { randomUUID } from "node:crypto";

const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY!,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET!,
});

const vault = process.env.VAULT_ADDRESS!;
const agentAddr = process.env.AGENT_ADDRESS!; // your Circle wallet

const res = await client.createContractExecutionTransaction({
  walletId: process.env.CIRCLE_WALLET_ID!,
  contractAddress: vault,
  abiFunctionSignature: "setAgent(address)",
  abiParameters: [agentAddr],
  fee: { type: "level", config: { feeLevel: "MEDIUM" } } as any,
  idempotencyKey: randomUUID(),
} as any);

console.log("setAgent tx:", res.data?.id);