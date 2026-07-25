import "dotenv/config";
import { createPublicClient, http, keccak256, toBytes, formatUnits } from "viem";

const pub = createPublicClient({ transport: http("https://arc-testnet.drpc.org") });
const vault = process.env.VAULT_ADDRESS! as `0x${string}`;
const registry = process.env.POLICY_REGISTRY_ADDRESS! as `0x${string}`;
const policyId = keccak256(toBytes(`${vault}:test-policy:1`));
const idHash = keccak256(toBytes("test-claimer-001"));

const vaultAbi = [{ type: "function", name: "usdcBalance", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] }];
const regAbi = [
  { type: "function", name: "isEnrolled", stateMutability: "view", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "capOf", stateMutability: "view", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [{ type: "uint256" }] },
];

const bal = await pub.readContract({ address: vault, abi: vaultAbi, functionName: "usdcBalance" });
const enrolled = await pub.readContract({ address: registry, abi: regAbi, functionName: "isEnrolled", args: [policyId, idHash] });
const cap = await pub.readContract({ address: registry, abi: regAbi, functionName: "capOf", args: [policyId, idHash] });

console.log("Vault USDC balance:", formatUnits(bal as bigint, 6));
console.log("Claimer enrolled:", enrolled);
console.log("Claimer cap:", formatUnits(cap as bigint, 6));