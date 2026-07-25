// High-level on-chain actions for the claim pipeline: read enrollment/cap,
// anchor a verified claim, and pay it from the vault — all via the Circle wallet.
import { createPublicClient, http, keccak256, encodePacked, toBytes } from "viem";
import { execContract } from "./circle.js";

const RPC = "https://arc-testnet.drpc.org";
const REGISTRY = process.env.POLICY_REGISTRY_ADDRESS!;
const ANCHOR = process.env.CLAIM_ANCHOR_ADDRESS!;
const VAULT = process.env.VAULT_ADDRESS!;

const arcTestnet = {
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
} as const;

const pub = createPublicClient({ chain: arcTestnet as any, transport: http(RPC) });

// --- Hash helpers (must match the frontend + contracts) ---
export function hashIdentifier(raw: string): `0x${string}` {
  return keccak256(toBytes(raw.trim().toLowerCase()));
}

// --- Reads ---
const registryReadAbi = [
  { type: "function", name: "isEnrolled", stateMutability: "view",
    inputs: [{ name: "policyId", type: "bytes32" }, { name: "identifierHash", type: "bytes32" }],
    outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "capOf", stateMutability: "view",
    inputs: [{ name: "policyId", type: "bytes32" }, { name: "identifierHash", type: "bytes32" }],
    outputs: [{ name: "", type: "uint256" }] },
] as const;

const anchorReadAbi = [
  { type: "function", name: "isImageUsed", stateMutability: "view",
    inputs: [{ name: "imageHash", type: "bytes32" }],
    outputs: [{ name: "", type: "bool" }] },
] as const;

export async function isEnrolled(policyId: `0x${string}`, idHash: `0x${string}`): Promise<boolean> {
  return (await pub.readContract({ address: REGISTRY as any, abi: registryReadAbi, functionName: "isEnrolled", args: [policyId, idHash] })) as boolean;
}

export async function capOf(policyId: `0x${string}`, idHash: `0x${string}`): Promise<bigint> {
  return (await pub.readContract({ address: REGISTRY as any, abi: registryReadAbi, functionName: "capOf", args: [policyId, idHash] })) as bigint;
}

export async function isImageUsed(imageHash: `0x${string}`): Promise<boolean> {
  return (await pub.readContract({ address: ANCHOR as any, abi: anchorReadAbi, functionName: "isImageUsed", args: [imageHash] })) as boolean;
}

// --- Writes (via Circle wallet) ---
export async function anchorClaim(args: {
  claimRef: `0x${string}`; policyId: `0x${string}`; identifierHash: `0x${string}`;
  imageHash: `0x${string}`; perilVerified: boolean; damageScore: number;
  payout: bigint; claimer: `0x${string}`;
}): Promise<string> {
  return execContract(
    ANCHOR,
    "anchorClaim(bytes32,bytes32,bytes32,bytes32,bool,uint16,uint256,address)",
    [args.claimRef, args.policyId, args.identifierHash, args.imageHash, args.perilVerified, args.damageScore, args.payout.toString(), args.claimer],
    "anchorClaim",
  );
}

export async function payClaim(args: {
  policyId: `0x${string}`; identifierHash: `0x${string}`; claimer: `0x${string}`;
  amount: bigint; perClaimerCap: bigint; claimRef: `0x${string}`;
}): Promise<string> {
  return execContract(
    VAULT,
    "payClaim(bytes32,bytes32,address,uint256,uint256,bytes32)",
    [args.policyId, args.identifierHash, args.claimer, args.amount.toString(), args.perClaimerCap.toString(), args.claimRef],
    "payClaim",
  );
}

// Build a unique claim reference.
export function makeClaimRef(policyId: string, idHash: string, imageHash: string): `0x${string}` {
  return keccak256(encodePacked(["bytes32", "bytes32", "bytes32"], [policyId as any, idHash as any, imageHash as any]));
}
