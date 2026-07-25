import "dotenv/config";
import { createPublicClient, http, formatUnits } from "viem";

const pub = createPublicClient({ transport: http("https://arc-testnet.drpc.org") });
const usdc = "0x3600000000000000000000000000000000000000" as `0x${string}`;
const wallet = process.env.CIRCLE_VAULT_ADDRESS! as `0x${string}`; // your Circle wallet

const abi = [{ type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] }];
const bal = await pub.readContract({ address: usdc, abi, functionName: "balanceOf", args: [wallet] });
console.log("Your wallet USDC:", formatUnits(bal as bigint, 6));