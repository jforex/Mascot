import "dotenv/config";
import { createPublicClient, http, keccak256, toBytes } from "viem";

const pub = createPublicClient({ transport: http("https://arc-testnet.drpc.org") });
const vault = process.env.VAULT_ADDRESS! as `0x${string}`;
const agent = process.env.AGENT_ADDRESS! as `0x${string}`;

const policyId = "0xe045a13c3ad074ee7231ad8e6450c6aec846be49c292251c532bcdefac1c1222" as `0x${string}`;
const idHash = keccak256(toBytes("test-claimer-001"));
const claimer = "0x2c3b021fe4250d296cfdc841dd6b5ae789d299a3" as `0x${string}`;
const claimRef = keccak256(toBytes("test-ref-sim"));

const vaultAbi = [{
  type: "function", name: "payClaim", stateMutability: "nonpayable",
  inputs: [
    { name: "policyId", type: "bytes32" },
    { name: "identifierHash", type: "bytes32" },
    { name: "claimer", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "perClaimerCap", type: "uint256" },
    { name: "claimRef", type: "bytes32" },
  ], outputs: [],
}];

try {
  await pub.simulateContract({
    address: vault, abi: vaultAbi, functionName: "payClaim",
    args: [policyId, idHash, claimer, 20000000n, 20000000n, claimRef],
    account: agent,
  });
  console.log("Simulation OK — payClaim would succeed");
} catch (e: any) {
  console.log("Revert reason:", e.shortMessage || e.message);
}