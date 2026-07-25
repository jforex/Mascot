import "dotenv/config";
import { initiateDeveloperControlledWalletsClient } from "@circle-fin/developer-controlled-wallets";
import { createPublicClient, http, keccak256, toBytes, encodePacked, parseUnits } from "viem";
import { randomUUID } from "node:crypto";

const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY!,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET!,
});
const walletId = process.env.CIRCLE_WALLET_ID!;
const vault = process.env.VAULT_ADDRESS!;
const registry = process.env.POLICY_REGISTRY_ADDRESS!;
const usdc = "0x3600000000000000000000000000000000000000";

const pub = createPublicClient({ transport: http("https://arc-testnet.drpc.org") });

// Test data
const IDENTIFIER = "TEST-CLAIMER-001";
const CAP = parseUnits("50", 6);           // 50 USDC cap
const FUND = parseUnits("100", 6);          // fund vault with 100 USDC
const policyId = keccak256(toBytes(`${vault}:test-policy:1`));
const idHash = keccak256(toBytes(IDENTIFIER.trim().toLowerCase()));
const batchHash = keccak256(toBytes(`${IDENTIFIER}=50`));

async function exec(contract: string, sig: string, params: any[], label: string) {
  const res = await client.createContractExecutionTransaction({
    walletId, contractAddress: contract,
    abiFunctionSignature: sig, abiParameters: params,
    fee: { type: "level", config: { feeLevel: "MEDIUM" } } as any,
    idempotencyKey: randomUUID(),
  } as any);
  console.log(`${label}: tx ${res.data?.id}`);
  return res.data?.id;
}

async function main() {
  console.log("policyId:", policyId);
  console.log("idHash:", idHash);

  // 1. Approve USDC to vault
  await exec(usdc, "approve(address,uint256)", [vault, FUND.toString()], "approve");
  await new Promise(r => setTimeout(r, 8000));

  // 2. Deposit into vault
  await exec(vault, "deposit(uint256)", [FUND.toString()], "deposit");
  await new Promise(r => setTimeout(r, 8000));

  // 3. Create policy
  await exec(registry, "createPolicy(bytes32,address,string,string,string,bytes32)",
    [policyId, vault, "Test Policy", "weather,flood,earthquake,wildfire", "Global", keccak256(toBytes("national_id"))], "createPolicy");
  await new Promise(r => setTimeout(r, 8000));

  // 4. Enroll the test claimer
  await exec(registry, "enrollBatch(bytes32,bytes32[],uint256[],bytes32)",
    [policyId, [idHash], [CAP.toString()], batchHash], "enrollBatch");

  console.log("\n=== SAVE THESE FOR THE CLAIM ===");
  console.log("Policy ID:", policyId);
  console.log("Identifier:", IDENTIFIER);
}

main().catch(e => { console.error(e.message); process.exit(1); });