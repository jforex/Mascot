import { readFileSync } from "node:fs";
import { initiateSmartContractPlatformClient } from "@circle-fin/smart-contract-platform";

const apiKey = process.env.CIRCLE_API_KEY!;
const entitySecret = process.env.CIRCLE_ENTITY_SECRET!;
const walletId = process.env.CIRCLE_WALLET_ID!;

const scp = initiateSmartContractPlatformClient({ apiKey, entitySecret });

function artifact(name: string) {
  const path = `contracts/out/${name}.sol/${name}.json`;
  const json = JSON.parse(readFileSync(path, "utf8"));
  return {
    abiJson: JSON.stringify(json.abi),
    bytecode: json.bytecode.object as string,
  };
}

async function main() {
  const { abiJson, bytecode } = artifact("PolicyRegistry");
  console.log("bytecode starts with 0x:", bytecode.startsWith("0x"));
  console.log("abi length:", abiJson.length);

  try {
    const res = await scp.deployContract({
      name: "Mascot PolicyRegistry",
      walletId,
      blockchain: "ARC-TESTNET" as any,
      abiJson,
      bytecode: bytecode.startsWith("0x") ? bytecode : `0x${bytecode}`,
      constructorParameters: [],
      feeLevel: "MEDIUM",
    });
    console.log("RAW RESPONSE:");
    console.log(JSON.stringify(res, null, 2));
  } catch (e: any) {
    console.log("DEPLOY ERROR:", e.message);
    if (e.response) console.log("RESPONSE DATA:", JSON.stringify(e.response.data, null, 2));
  }
}

main().catch((e) => console.error(e.message || e));
