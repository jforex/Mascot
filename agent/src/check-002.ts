import "dotenv/config";
import { createPublicClient, http, keccak256, toBytes, formatUnits } from "viem";

const pub = createPublicClient({ transport: http("https://arc-testnet.drpc.org") });
const vault = process.env.VAULT_ADDRESS! as `0x${string}`;
const registry = process.env.POLICY_REGISTRY_ADDRESS! as `0x${string}`;
const policyId = keccak256(toBytes(`${vault}:test-policy:1`));
const idHash = keccak256(toBytes("test-claimer-002"));

const vaultAbi = [{ type: "function", name: "remainingLimit", stateMutability: "view",
  inputs: [{ type: "bytes32" }, { type: "bytes32" }, { type: "uint256" }], outputs: [{ type: "uint256" }] }];
const regAbi = [{ type: "function", name: "capOf", stateMutability: "view",
  inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [{ type: "uint256" }] }];

const cap = await pub.readContract({ address: registry, abi: regAbi, functionName: "capOf", args: [policyId, idHash] });
const remaining = await pub.readContract({ address: vault, abi: vaultAbi, functionName: "remainingLimit", args: [policyId, idHash, cap] });

console.log("Cap:", formatUnits(cap as bigint, 6));
console.log("Remaining:", formatUnits(remaining as bigint, 6));