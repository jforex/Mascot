import { keccak256, toBytes, toHex } from "viem";

// Hash a claimer identifier (raw PII stays off-chain; only the hash is anchored).
export function hashIdentifier(raw: string): `0x${string}` {
  return keccak256(toBytes(raw.trim().toLowerCase()));
}

// Hash the identifier-type label the insurer chose (e.g. "national_id").
export function hashIdentifierType(label: string): `0x${string}` {
  return keccak256(toBytes(label.trim().toLowerCase()));
}

// Deterministic policyId from insurer address + name + nonce.
export function makePolicyId(insurer: string, name: string, nonce: number): `0x${string}` {
  return keccak256(toBytes(`${insurer.toLowerCase()}:${name}:${nonce}`));
}

// Hash of a full enrollment batch, for tamper-evidence.
export function hashBatch(rows: { id: string; cap: string }[]): `0x${string}` {
  const joined = rows.map((r) => `${r.id}=${r.cap}`).join("|");
  return keccak256(toBytes(joined));
}

export { toHex };
