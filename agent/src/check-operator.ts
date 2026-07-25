import { createPublicClient, http } from "viem";

const pub = createPublicClient({
  transport: http("https://arc-testnet.drpc.org"),
});

const vaultAbi = [
  { type: "function", name: "agent", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "insurer", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
];

const vault = "0xafb9ee2c1206f6351b65dacea737d230c3a61c64";
const agent = await pub.readContract({ address: vault, abi: vaultAbi, functionName: "agent" });
const insurer = await pub.readContract({ address: vault, abi: vaultAbi, functionName: "insurer" });
console.log("Vault agent (operator):", agent);
console.log("Vault insurer (owner):", insurer);
console.log("Your Circle wallet:    ", "0x635d2aae27c436270399a44b5b03a8d4a5183988");