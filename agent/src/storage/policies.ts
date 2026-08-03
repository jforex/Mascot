// Off-chain policy + enrollment registry, extending the same pattern as
// policy-modes.ts.
//
// Why off-chain: PolicyRegistry.sol has no "list policies by insurer" getter
// (its Policy struct is a plain mapping, not an enumerable array), and adding
// one means redeploying — the same risk to the already-enrolled test policy
// on Arc testnet flagged in policy-modes.ts. The alternative, scanning
// PolicyCreated logs via getLogs, was tested directly against the deployed
// contract on the live RPC (rpc.testnet.arc.network) before choosing this
// path: the endpoint enforces an undocumented, inconsistent block-range cap
// somewhere between ~10k and ~15k blocks (10k reliably worked, 12k and above
// failed unpredictably even below that ceiling), and the chain is already
// past block 55,000,000 with an unknown deployment block. A correct scan
// would mean thousands of chunked, retried calls against a flaky public
// RPC — not practical to make reliable in the time available. So creation
// and enrollment are recorded here at write time instead, by the same
// client that just sent the transaction.
//
// Enrolled identifier hashes have the same problem one level deeper: even
// full event-log access would only prove a hash was *ever* enrolled, not
// give a clean "current roster" without re-deriving state from every
// ClaimerEnrolled log. Recording the roster at enrollment time sidesteps
// that entirely — cap/remaining are still read live from the contract
// (registry.capOf + vault.remainingLimit), so those numbers can never drift
// from on-chain truth; only the "which hashes exist" list is off-chain.
import { readFile, writeFile } from "fs/promises";
import { fileURLToPath } from "url";
import path from "path";
import type { ClaimMode } from "./policy-modes.js";

export interface PolicyRecord {
  policyId: string;
  insurer: string; // provider wallet address, lowercased
  name: string;
  region: string;
  peril: string; // comma-joined, matches the on-chain string
  idType: string;
  orgType: string;
  mode: ClaimMode;
  createdAt: string; // ISO timestamp
}

export interface EnrollmentRecord {
  identifierHash: string;
  cap: string; // whole-USDC string as entered in the CSV, for display only
  enrolledAt: string;
}

interface Store {
  policies: PolicyRecord[];
  enrollments: Record<string, EnrollmentRecord[]>; // policyId -> rows
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.join(__dirname, "..", "..", "data", "policies.json");

async function readStore(): Promise<Store> {
  try {
    const raw = JSON.parse(await readFile(STORE_PATH, "utf-8"));
    return { policies: raw.policies ?? [], enrollments: raw.enrollments ?? {} };
  } catch {
    return { policies: [], enrollments: {} };
  }
}

async function writeStore(store: Store): Promise<void> {
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2));
}

export async function recordPolicy(record: Omit<PolicyRecord, "createdAt">): Promise<void> {
  const store = await readStore();
  const policyId = record.policyId.toLowerCase();
  const insurer = record.insurer.toLowerCase();
  // Idempotent: a retried request (e.g. the client re-firing after a flaky
  // response) shouldn't duplicate the entry.
  if (store.policies.some((p) => p.policyId === policyId)) return;
  store.policies.push({ ...record, policyId, insurer, createdAt: new Date().toISOString() });
  await writeStore(store);
}

export async function listPoliciesByInsurer(insurer: string): Promise<PolicyRecord[]> {
  const store = await readStore();
  const lower = insurer.toLowerCase();
  return store.policies.filter((p) => p.insurer === lower);
}

export async function recordEnrollment(policyId: string, rows: EnrollmentRecord[]): Promise<void> {
  const store = await readStore();
  const key = policyId.toLowerCase();
  const existing = store.enrollments[key] ?? [];
  // Re-enrolling the same hash (e.g. a corrected CSV re-upload) replaces its
  // row rather than duplicating it — cap/remaining still come from the
  // contract, so this list only needs to track "which hashes exist".
  const byHash = new Map(existing.map((r) => [r.identifierHash, r]));
  for (const row of rows) byHash.set(row.identifierHash, row);
  store.enrollments[key] = Array.from(byHash.values());
  await writeStore(store);
}

export async function listEnrollments(policyId: string): Promise<EnrollmentRecord[]> {
  const store = await readStore();
  return store.enrollments[policyId.toLowerCase()] ?? [];
}
