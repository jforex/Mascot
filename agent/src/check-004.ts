import "dotenv/config";
import { createPublicClient, http, keccak256, toBytes, formatUnits } from "viem";

const pub = createPublicClient({ transport: http("https://arc-testnet.drpc.org") });
const registry = process.env.POLICY_REGISTRY_ADDRESS! as `0x${string}`;
const vault = process.env.VAULT_ADDRESS! as `0x${string}`;
const policyId = keccak256(toBytes(`${vault}:test-policy:1`));
const idHash = keccak256(toBytes("test-claimer-004"));

const regAbi = [
  { type: "function", name: "isEnrolled", stateMutability: "view", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "capOf", stateMutability: "view", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [{ type: "uint256" }] },
];

const enrolled = await pub.readContract({ address: registry, abi: regAbi, functionName: "isEnrolled", args: [policyId, idHash] });
const cap = await pub.readContract({ address: registry, abi: regAbi, functionName: "capOf", args: [policyId, idHash] });
console.log("Enrolled:", enrolled, "Cap:", formatUnits(cap as bigint, 6));