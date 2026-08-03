// Deployed Mascot contracts on Arc Testnet + shared token addresses.
export const CONTRACTS = {
  policyRegistry: "0xde803356cae801696b2b3b8882562b889c744522",
  claimAnchor: "0xbc11741d0b160987c6d7d130f8cab82dc76da0e0",
  vault: "0xafb9ee2c1206f6351b65dacea737d230c3a61c64",
  usdc: "0x3600000000000000000000000000000000000000",
  usyc: "0xe9185F0c5F296Ed1797AaE4238D26CCaBEadb86C",
  usycTeller: "0x9fdF14c5B14173D74C08Af27AebFf39240dC105A",
} as const;

export const USDC_DECIMALS = 6;

// Minimal ABIs — only the functions the insurer UI calls.
export const policyRegistryAbi = [
  {
    type: "function",
    name: "createPolicy",
    stateMutability: "nonpayable",
    inputs: [
      { name: "policyId", type: "bytes32" },
      { name: "vault", type: "address" },
      { name: "name", type: "string" },
      { name: "peril", type: "string" },
      { name: "region", type: "string" },
      { name: "identifierTypeHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "enrollBatch",
    stateMutability: "nonpayable",
    inputs: [
      { name: "policyId", type: "bytes32" },
      { name: "identifierHashes", type: "bytes32[]" },
      { name: "caps", type: "uint256[]" },
      { name: "batchHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "setActive",
    stateMutability: "nonpayable",
    inputs: [
      { name: "policyId", type: "bytes32" },
      { name: "active", type: "bool" },
    ],
    outputs: [],
  },
  {
    // Auto-generated getter for the public `policies` mapping — returns every
    // non-mapping/non-array field of the Policy struct, in declaration order.
    // Verified directly against the deployed contract before relying on it.
    type: "function",
    name: "policies",
    stateMutability: "view",
    inputs: [{ name: "", type: "bytes32" }],
    outputs: [
      { name: "insurer", type: "address" },
      { name: "vault", type: "address" },
      { name: "name", type: "string" },
      { name: "peril", type: "string" },
      { name: "region", type: "string" },
      { name: "identifierTypeHash", type: "bytes32" },
      { name: "active", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "capOf",
    stateMutability: "view",
    inputs: [
      { name: "policyId", type: "bytes32" },
      { name: "identifierHash", type: "bytes32" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const vaultAbi = [
  { type: "function", name: "deposit", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "withdraw", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }], outputs: [] },
  {
    type: "function", name: "setRules", stateMutability: "nonpayable",
    inputs: [
      { name: "_deployAboveBalance", type: "uint256" },
      { name: "_deployPercentBps", type: "uint16" },
      { name: "_redeemBelowBalance", type: "uint256" },
      { name: "_redeemToBalance", type: "uint256" },
    ], outputs: [],
  },
  { type: "function", name: "usdcBalance", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "deployAboveBalance", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "deployPercentBps", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint16" }] },
  { type: "function", name: "redeemBelowBalance", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  {
    type: "function", name: "remainingLimit", stateMutability: "view",
    inputs: [
      { name: "policyId", type: "bytes32" },
      { name: "identifierHash", type: "bytes32" },
      { name: "perClaimerCap", type: "uint256" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const erc20Abi = [
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
] as const;
