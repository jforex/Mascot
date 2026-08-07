// Deploys a fresh MascotVault for a provider via Circle's Smart Contract
// Platform, using the agent's own developer-controlled wallet as the
// deploying/gas-paying wallet — same mechanism as deploy-contracts.ts /
// deploy-rest.ts at the repo root, extracted here so the agent server can
// call it per-provider instead of once at repo setup.
//
// Important: the DEPLOYING wallet (the agent's DCW, which pays gas and signs
// the deploy tx) is NOT the vault's owner. MascotVault's constructor takes
// `_insurer` as an explicit parameter independent of msg.sender, so the
// deployed vault's `insurer` is set to the PROVIDER's own Circle (UCW)
// wallet address — the agent never gains any control over the vault itself,
// it only pays to bring it into existence. Verified by reading
// MascotVault.sol's constructor before relying on this.
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { initiateSmartContractPlatformClient } from "@circle-fin/smart-contract-platform";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// contracts/out lives at the repo root, three levels up from agent/src/chain.
const CONTRACTS_OUT = path.join(__dirname, "..", "..", "..", "contracts", "out");

const USDC = "0x3600000000000000000000000000000000000000";
const TELLER = "0x9fdF14c5B14173D74C08Af27AebFf39240dC105A";

const scp = initiateSmartContractPlatformClient({
  apiKey: process.env.CIRCLE_API_KEY!,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET!,
});

function artifact(name: string) {
  const filePath = path.join(CONTRACTS_OUT, `${name}.sol`, `${name}.json`);
  const json = JSON.parse(readFileSync(filePath, "utf8"));
  const bc = json.bytecode.object as string;
  return { abiJson: JSON.stringify(json.abi), bytecode: bc.startsWith("0x") ? bc : `0x${bc}` };
}

async function pollContract(contractId: string): Promise<string> {
  for (;;) {
    const res = await scp.getContract({ id: contractId });
    const c: any = res.data?.contract;
    const status = c?.deploymentStatus ?? c?.status;
    if (status === "COMPLETE" || status === "CONFIRMED") {
      const address = c?.contractAddress ?? c?.address;
      if (!address) throw new Error(`Deployment reported ${status} but no contract address was returned`);
      return address;
    }
    if (status === "FAILED") {
      throw new Error(`Vault deploy FAILED: ${c?.deploymentErrorReason ?? ""} ${c?.deploymentErrorDetails ?? ""}`);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

/** Deploy a fresh MascotVault with insurer = providerAddress. Returns the new vault's address. */
export async function deployVaultForProvider(providerAddress: string): Promise<string> {
  const walletId = process.env.CIRCLE_WALLET_ID!;
  if (!walletId) throw new Error("CIRCLE_WALLET_ID is required to deploy a vault (agent's deploying wallet)");

  const { abiJson, bytecode } = artifact("MascotVault");
  try {
    const res = await scp.deployContract({
      // Circle requires an alphanumeric name (no punctuation) — confirmed
      // against the live API, which rejected "Mascot Vault — 0xAbAb...".
      name: `MascotVault ${providerAddress.slice(2, 10)}`,
      walletId,
      blockchain: "ARC-TESTNET" as any,
      abiJson,
      bytecode,
      constructorParameters: [providerAddress, USDC, TELLER],
      fee: { type: "level", config: { feeLevel: "MEDIUM" } } as any,
      idempotencyKey: randomUUID(),
    } as any);

    const contractId = res.data?.contractId ?? (res.data as any)?.contract?.id;
    if (!contractId) throw new Error("Circle did not return a contractId for the vault deploy");
    return await pollContract(contractId);
  } catch (e: any) {
    console.log("[deployVaultForProvider] Circle full error:", JSON.stringify(e?.response?.data ?? e, Object.getOwnPropertyNames(e?.response?.data ?? e)));
    throw e;
  }
}
