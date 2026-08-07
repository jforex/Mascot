// Off-chain provider registry, same pattern as policies.ts / policy-modes.ts.
//
// Maps a provider's own Circle wallet address to the MascotVault deployed for
// them. There's no contract to query this from — a MascotVault doesn't know
// about other vaults, and there's no factory/registry contract deployed that
// tracks "which vault belongs to which insurer" (each vault is deployed
// standalone via Circle's Smart Contract Platform, same mechanism as
// deploy-contracts.ts). So this file is the only place that mapping exists.
import { readFile, writeFile } from "fs/promises";
import { fileURLToPath } from "url";
import path from "path";

export interface ProviderRecord {
  providerAddress: string; // the provider's own Circle (UCW) wallet address, lowercased
  vaultAddress: string;    // MascotVault deployed with insurer = providerAddress
  createdAt: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.join(__dirname, "..", "..", "data", "providers.json");

async function readStore(): Promise<ProviderRecord[]> {
  try {
    const raw = JSON.parse(await readFile(STORE_PATH, "utf-8"));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

async function writeStore(records: ProviderRecord[]): Promise<void> {
  await writeFile(STORE_PATH, JSON.stringify(records, null, 2));
}

export async function getVaultForProvider(providerAddress: string): Promise<ProviderRecord | null> {
  const store = await readStore();
  const lower = providerAddress.toLowerCase();
  return store.find((r) => r.providerAddress === lower) ?? null;
}

export async function recordProviderVault(providerAddress: string, vaultAddress: string): Promise<ProviderRecord> {
  const store = await readStore();
  const lower = providerAddress.toLowerCase();
  // One vault per provider — if they somehow call create-vault twice, return
  // the existing record instead of deploying (and orphaning) a second vault.
  const existing = store.find((r) => r.providerAddress === lower);
  if (existing) return existing;
  const record: ProviderRecord = {
    providerAddress: lower,
    vaultAddress: vaultAddress.toLowerCase(),
    createdAt: new Date().toISOString(),
  };
  store.push(record);
  await writeStore(store);
  return record;
}
