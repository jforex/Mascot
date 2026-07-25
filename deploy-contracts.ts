import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { initiateSmartContractPlatformClient } from "@circle-fin/smart-contract-platform";

const apiKey = process.env.CIRCLE_API_KEY!;
const entitySecret = process.env.CIRCLE_ENTITY_SECRET!;
const walletId = process.env.CIRCLE_WALLET_ID!;
const agent = process.env.AGENT_ADDRESS!;
const vaultOwner = process.env.CIRCLE_VAULT_ADDRESS!;

const USDC = "0x3600000000000000000000000000000000000000";
const TELLER = "0x9fdF14c5B14173D74C08Af27AebFf39240dC105A";

const scp = initiateSmartContractPlatformClient({ apiKey, entitySecret });

function artifact(name: string) {
  const path = `contracts/out/${name}.sol/${name}.json`;
  const json = JSON.parse(readFileSync(path, "utf8"));
  const bc = json.bytecode.object as string;
  return {
    abiJson: JSON.stringify(json.abi),
    bytecode: bc.startsWith("0x") ? bc : `0x${bc}`,
  };
}

async function pollContract(contractId: string, label: string) {
  for (;;) {
    const res = await scp.getContract({ id: contractId });
    const c = res.data?.contract;
    const status = c?.deploymentStatus;
    if (status === "COMPLETE" || status === "CONFIRMED") {
      return (c as any)?.contractAddress ?? (c as any)?.address;
    }
    if (status === "FAILED") {
      throw new Error(
        `${label} FAILED: ${(c as any)?.deploymentErrorReason ?? ""} ${(c as any)?.deploymentErrorDetails ?? ""}`,
      );
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

async function deploy(name: string, contractName: string, constructorParameters: unknown[]) {
  const { abiJson, bytecode } = artifact(contractName);
  const res = await scp.deployContract({
    name,
    walletId,
    blockchain: "ARC-TESTNET" as any,
    abiJson,
    bytecode,
    constructorParameters,
    fee: { type: "level", config: { feeLevel: "MEDIUM" } } as any,
    idempotencyKey: randomUUID(),
  } as any);

  const contractId = res.data?.contractId ?? (res.data as any)?.contract?.id;
  console.log(name + ": initiated (contractId " + contractId + ")...");
  const address = await pollContract(contractId, name);
  console.log(name + ": " + address);
  return address as string;
}

async function main() {
  const registry = await deploy("Mascot PolicyRegistry", "PolicyRegistry", []);
  const anchor = await deploy("Mascot ClaimAnchor", "ClaimAnchor", [agent]);
  const vault = await deploy("Mascot Vault demo", "MascotVault", [vaultOwner, USDC, TELLER]);

  console.log("\n--- Add these to .env ---");
  console.log("POLICY_REGISTRY_ADDRESS=" + registry);
  console.log("CLAIM_ANCHOR_ADDRESS=" + anchor);
  console.log("MASCOT_VAULT_ADDRESS=" + vault);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
