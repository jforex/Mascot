import { initiateSmartContractPlatformClient } from "@circle-fin/smart-contract-platform";
import { initiateDeveloperControlledWalletsClient } from "@circle-fin/developer-controlled-wallets";

const apiKey = process.env.CIRCLE_API_KEY!;
const entitySecret = process.env.CIRCLE_ENTITY_SECRET!;

try {
  const scp = initiateSmartContractPlatformClient({ apiKey, entitySecret });
  console.log("SCP client OK");
} catch (e: any) {
  console.log("SCP FAILED:", e.message);
}

try {
  const w = initiateDeveloperControlledWalletsClient({ apiKey, entitySecret });
  console.log("Wallets client OK");
} catch (e: any) {
  console.log("Wallets FAILED:", e.message);
}