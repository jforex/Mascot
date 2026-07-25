// The agent signs on-chain actions through its Circle developer-controlled wallet
// (MPC-signed, no raw key). Anchoring a claim and paying it are contract executions.
import { initiateDeveloperControlledWalletsClient } from "@circle-fin/developer-controlled-wallets";
import { randomUUID } from "node:crypto";

const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY!,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET!,
});

const walletId = process.env.CIRCLE_WALLET_ID!;

const TERMINAL = new Set(["COMPLETE", "FAILED", "CANCELLED", "DENIED"]);

async function pollTx(txId: string, label: string) {
  for (;;) {
    const res = await client.getTransaction({ id: txId });
    const tx = res.data?.transaction;
    const state = tx?.state;
    if (state && TERMINAL.has(state)) {
      if (state !== "COMPLETE") {
        throw new Error(`${label} ${state}: ${(tx as any)?.errorReason ?? ""}`);
      }
      return tx;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

// Execute a contract write via the Circle wallet. abiFunctionSignature is like
// "anchorClaim(bytes32,bytes32,bytes32,bytes32,bool,uint16,uint256,address)".
export async function execContract(
  contractAddress: string,
  abiFunctionSignature: string,
  abiParameters: unknown[],
  label: string,
): Promise<string> {
  // A missing env var surfaces here as an opaque Circle "API parameter invalid",
  // so fail fast with the name of the call that's misconfigured instead.
  if (!contractAddress) {
    throw new Error(`[${label}] contractAddress is empty — check the *_ADDRESS env var for this contract`);
  }
  console.log(`[${label}] calling ${abiFunctionSignature}`);
  console.log(`[${label}] params:`, JSON.stringify(abiParameters));
  try {
    const res = await client.createContractExecutionTransaction({
      walletId,
      contractAddress,
      abiFunctionSignature,
      abiParameters: abiParameters as any,
      fee: { type: "level", config: { feeLevel: "MEDIUM" } } as any,
      idempotencyKey: randomUUID(),
    } as any);
    const txId = res.data?.id!;
    const tx = await pollTx(txId, label);
    return (tx as any)?.txHash ?? txId;
  } catch (e: any) {
    console.log(`[${label}] Circle full error:`, JSON.stringify(e?.response?.data ?? e, Object.getOwnPropertyNames(e?.response?.data ?? e)));
    throw e;
  }
}
