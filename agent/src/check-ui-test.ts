import "dotenv/config";
import { createPublicClient, http, keccak256, toBytes, formatUnits } from "viem";

const pub = createPublicClient({ transport: http("https://arc-testnet.drpc.org") });
const registry = process.env.POLICY_REGISTRY_ADDRESS! as `0x${string}`;
const policyId = "0xe045a13c3ad074ee7231ad8e6450c6aec846be49c292251c532bcdefac1c1222" as `0x${string}`;
const idHash = keccak256(toBytes("ui-event-test-001"));

const regAbi = [
  { type: "function", name: "isEnrolled", stateMutability: "view", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "capOf", stateMutability: "view", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [{ type: "uint256" }] },
];

const enrolled = await pub.readContract({ address: registry, abi: regAbi, functionName: "isEnrolled", args: [policyId, idHash] });
const cap = await pub.readContract({ address: registry, abi: regAbi, functionName: "capOf", args: [policyId, idHash] });
console.log("Enrolled:", enrolled, "Cap:", formatUnits(cap as bigint, 6));