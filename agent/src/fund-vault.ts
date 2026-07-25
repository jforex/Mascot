import "dotenv/config";
import { initiateDeveloperControlledWalletsClient } from "@circle-fin/developer-controlled-wallets";
import { parseUnits } from "viem";
import { randomUUID } from "node:crypto";

const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY!,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET!,
});
const walletId = process.env.CIRCLE_WALLET_ID!;
const vault = process.env.VAULT_ADDRESS!;
const usdc = "0x3600000000000000000000000000000000000000";
const FUND = parseUnits("20", 6);

async function exec(contract: string, sig: string, params: any[], label: string) {
  const res = await client.createContractExecutionTransaction({
    walletId, contractAddress: contract,
    abiFunctionSignature: sig, abiParameters: params,
    fee: { type: "level", config: { feeLevel: "MEDIUM" } } as any,
    idempotencyKey: randomUUID(),
  } as any);
  console.log(`${label}: tx ${res.data?.id}`);
}

await exec(usdc, "approve(address,uint256)", [vault, FUND.toString()], "approve");
await new Promise(r => setTimeout(r, 15000)); // wait longer for approve to confirm
await exec(vault, "deposit(uint256)", [FUND.toString()], "deposit");
console.log("Done — wait 30s then re-check vault balance");