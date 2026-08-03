// Off-chain policy-mode registry. PolicyRegistry.sol has no mode field and
// redeploying risks the already-enrolled test policy on Arc testnet, so the
// verified/area flag lives here instead — a small JSON file the agent both
// serves (for the web app to write/read) and consults directly in the claim
// pipeline. Same trust model as everything else the agent already owns
// (Circle keys, oracle calls): a single source of truth, no separate DB.
import { readFile, writeFile } from "fs/promises";
import { fileURLToPath } from "url";
import path from "path";

export type ClaimMode = "verified" | "area";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.join(__dirname, "..", "..", "data", "policy-modes.json");

async function readStore(): Promise<Record<string, ClaimMode>> {
  try {
    return JSON.parse(await readFile(STORE_PATH, "utf-8"));
  } catch {
    return {};
  }
}

export async function getPolicyMode(policyId: string): Promise<ClaimMode> {
  const store = await readStore();
  // Default to verified — the mode this app has always run in — so any
  // policy created before this feature existed keeps its current behavior.
  return store[policyId.toLowerCase()] ?? "verified";
}

export async function setPolicyMode(policyId: string, mode: ClaimMode): Promise<void> {
  const store = await readStore();
  store[policyId.toLowerCase()] = mode;
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2));
}
