import "dotenv/config";
import express from "express";
import cors from "cors";
import { createGatewayMiddleware } from "@circle-fin/x402-batching/server";
import type { PaymentRequest } from "@circle-fin/x402-batching/server";
import { runClaim } from "./pipeline.js";
import { verifyPeril } from "./oracles/verify.js";
import { getPolicyMode, setPolicyMode, type ClaimMode } from "./storage/policy-modes.js";
import { recordPolicy, listPoliciesByInsurer, recordEnrollment, listEnrollments } from "./storage/policies.js";
import { getClaimEvent } from "./storage/claim-events.js";
import { getVaultForProvider, recordProviderVault } from "./storage/providers.js";
import { deployVaultForProvider } from "./chain/deploy-vault.js";
import { isAddress, createPublicClient, http } from "viem";

const readClient = createPublicClient({ transport: http("https://rpc.testnet.arc.network") });
const vaultBalanceAbi = [
  { type: "function", name: "usdcBalance", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const vaultRemainingLimitAbi = [
  { type: "function", name: "remainingLimit", stateMutability: "view",
    inputs: [{ name: "policyId", type: "bytes32" }, { name: "identifierHash", type: "bytes32" }, { name: "perClaimerCap", type: "uint256" }],
    outputs: [{ type: "uint256" }] },
] as const;
const vaultAgentAbi = [
  { type: "function", name: "agent", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;
const erc20BalanceAbi = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] },
] as const;
const USDC_ADDRESS = "0x3600000000000000000000000000000000000000";
const POLICY_REGISTRY = process.env.POLICY_REGISTRY_ADDRESS as `0x${string}`;
const registryAbi = [
  { type: "function", name: "policies", stateMutability: "view",
    inputs: [{ name: "", type: "bytes32" }],
    outputs: [
      { name: "insurer", type: "address" }, { name: "vault", type: "address" },
      { name: "name", type: "string" }, { name: "peril", type: "string" },
      { name: "region", type: "string" }, { name: "identifierTypeHash", type: "bytes32" },
      { name: "active", type: "bool" },
    ] },
  { type: "function", name: "capOf", stateMutability: "view",
    inputs: [{ name: "policyId", type: "bytes32" }, { name: "identifierHash", type: "bytes32" }],
    outputs: [{ type: "uint256" }] },
] as const;

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));

// --- x402 payment gate (Circle Gateway / Nanopayments) ---
// Arc testnet is not served by the Coinbase/x402.org facilitators; Circle's
// hosted Gateway facilitator is what advertises eip155:5042002. Callers settle
// gas-free USDC to the agent's Circle wallet, batched by Gateway.
const ARC_TESTNET = "eip155:5042002";
const VERIFY_PRICE = process.env.VERIFY_PRICE ?? "$0.01";

const sellerAddress = process.env.AGENT_ADDRESS;
if (!sellerAddress) {
  throw new Error("AGENT_ADDRESS is required — it receives x402 payouts for /verify");
}

const gateway = createGatewayMiddleware({
  sellerAddress,
  networks: [ARC_TESTNET],
  facilitatorUrl: process.env.X402_FACILITATOR_URL ?? "https://gateway-api-testnet.circle.com",
  description: "Mascot live peril verification (multi-oracle)",
});

app.get("/health", (_req, res) => res.json({ ok: true, service: "mascot-agent" }));

// The address a provider must authorize via vault.setAgent(...) so the agent
// can call payClaim on their vault. Exposed so the provider UI doesn't have
// to hardcode/duplicate this.
app.get("/agent-address", (_req, res) => res.json({ ok: true, address: sellerAddress }));

// Live USDC balance of the agent's own wallet — shown alongside its address
// on the provider vault page so a provider can see the agent is actually
// funded and able to pay gas for claim payouts, not just configured.
app.get("/agent-balance", async (_req, res) => {
  try {
    const balance = await readClient.readContract({
      address: USDC_ADDRESS,
      abi: erc20BalanceAbi,
      functionName: "balanceOf",
      args: [sellerAddress as `0x${string}`],
    });
    res.json({ ok: true, balance: balance.toString() });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// --- Policy mode registry (off-chain — see storage/policy-modes.ts) ---
app.post("/policy-mode", async (req, res) => {
  try {
    const { policyId, mode } = req.body as { policyId?: string; mode?: ClaimMode };
    if (!policyId || (mode !== "verified" && mode !== "area")) {
      return res.status(400).json({ ok: false, reason: "Need policyId and mode ('verified' | 'area')" });
    }
    await setPolicyMode(policyId, mode);
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

app.get("/policy-mode/:policyId", async (req, res) => {
  try {
    const mode = await getPolicyMode(req.params.policyId);
    res.json({ ok: true, mode });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// --- Provider-created-policies + enrollment registry (off-chain — see
// storage/policies.ts for why: PolicyRegistry.sol has no list-by-insurer
// getter, and event-log scanning was tested against the live RPC and found
// too unreliable to build on in the time available). ---
app.post("/policies", async (req, res) => {
  try {
    const { policyId, insurer, name, region, peril, idType, orgType, mode } = req.body as {
      policyId?: string; insurer?: string; name?: string; region?: string;
      peril?: string; idType?: string; orgType?: string; mode?: ClaimMode;
    };
    if (!policyId || !insurer || !name || !region || !peril || !idType || !orgType || !mode) {
      return res.status(400).json({ ok: false, reason: "Missing required fields" });
    }
    await recordPolicy({ policyId, insurer, name, region, peril, idType, orgType, mode });
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

app.get("/policies/:insurer", async (req, res) => {
  try {
    const policies = await listPoliciesByInsurer(req.params.insurer);
    res.json({ ok: true, policies });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

app.post("/enrollments", async (req, res) => {
  try {
    const { policyId, rows } = req.body as { policyId?: string; rows?: { identifierHash: string; cap: string }[] };
    if (!policyId || !Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ ok: false, reason: "Need policyId and a non-empty rows array" });
    }
    const enrolledAt = new Date().toISOString();
    await recordEnrollment(policyId, rows.map((r) => ({ ...r, enrolledAt })));
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

app.get("/enrollments/:policyId", async (req, res) => {
  try {
    const rows = await listEnrollments(req.params.policyId);
    res.json({ ok: true, rows });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// Live on-chain active/paused status + vault address for a policy — the
// off-chain record above only tells us *which* policies exist, not their
// current active flag, since that can change after creation (setActive).
// Used by the Circle-native "My Policies" page in place of wagmi's
// useReadContracts, which that flow has no wallet connection to drive.
app.get("/policy-status/:policyId", async (req, res) => {
  try {
    const policy = await readClient.readContract({
      address: POLICY_REGISTRY,
      abi: registryAbi,
      functionName: "policies",
      args: [req.params.policyId as `0x${string}`],
    });
    const [, vault, , , , , active] = policy as readonly [string, string, string, string, string, string, boolean];
    res.json({ ok: true, active, vault });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// Live cap + remaining limit for one enrolled claimer hash on one policy.
// Same numbers the legacy /policies page reads via wagmi's useReadContracts;
// this is the Circle-native equivalent since that flow has no wallet client.
app.get("/claimer-cap/:policyId/:identifierHash", async (req, res) => {
  try {
    const { policyId, identifierHash } = req.params;
    const cap = await readClient.readContract({
      address: POLICY_REGISTRY,
      abi: registryAbi,
      functionName: "capOf",
      args: [policyId as `0x${string}`, identifierHash as `0x${string}`],
    });
    const policy = await readClient.readContract({
      address: POLICY_REGISTRY,
      abi: registryAbi,
      functionName: "policies",
      args: [policyId as `0x${string}`],
    });
    const [, vault] = policy as readonly [string, string, string, string, string, string, boolean];
    const remaining = await readClient.readContract({
      address: vault as `0x${string}`,
      abi: vaultRemainingLimitAbi,
      functionName: "remainingLimit",
      args: [policyId as `0x${string}`, identifierHash as `0x${string}`, cap],
    });
    res.json({ ok: true, cap: cap.toString(), remaining: remaining.toString() });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// --- Which specific event justified a given paid claim (off-chain — see
// storage/claim-events.ts for why ClaimAnchor.sol isn't touched). ---
app.get("/claim-events/:claimRef", async (req, res) => {
  try {
    const record = await getClaimEvent(req.params.claimRef);
    if (!record) return res.status(404).json({ ok: false, reason: "No matched-event record for this claimRef" });
    res.json({ ok: true, record });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// --- Provider vaults (self-serve, Circle-native — see storage/providers.ts
// and chain/deploy-vault.ts). Each provider gets their own MascotVault,
// deployed on demand and owned by their own Circle (UCW) wallet, not the
// agent's. The agent's DCW only pays gas for the deploy transaction. ---
app.get("/provider/:address", async (req, res) => {
  try {
    if (!isAddress(req.params.address)) {
      return res.status(400).json({ ok: false, reason: "Not a valid address" });
    }
    const record = await getVaultForProvider(req.params.address);
    res.json({ ok: true, record });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

app.post("/provider/create-vault", async (req, res) => {
  try {
    const { providerAddress } = req.body as { providerAddress?: string };
    if (!providerAddress || !isAddress(providerAddress)) {
      return res.status(400).json({ ok: false, reason: "providerAddress is required and must be a valid address" });
    }
    // Idempotent: if this provider already has a vault, hand back the
    // existing one instead of deploying (and orphaning) a second one.
    const existing = await getVaultForProvider(providerAddress);
    if (existing) return res.json({ ok: true, record: existing, alreadyExisted: true });

    const vaultAddress = await deployVaultForProvider(providerAddress);
    const record = await recordProviderVault(providerAddress, vaultAddress);
    res.json({ ok: true, record, alreadyExisted: false });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// Public read of any deployed vault's USDC reserve — used by the provider
// vault-management page, which (unlike the old hardcoded-vault page) doesn't
// know its vault address until it looks up the provider's own record.
app.get("/provider/vault-balance/:vaultAddress", async (req, res) => {
  try {
    if (!isAddress(req.params.vaultAddress)) {
      return res.status(400).json({ ok: false, reason: "Not a valid address" });
    }
    const balance = await readClient.readContract({
      address: req.params.vaultAddress as `0x${string}`,
      abi: vaultBalanceAbi,
      functionName: "usdcBalance",
    });
    res.json({ ok: true, balance: balance.toString() });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// The vault's currently-authorized agent address (public `agent` state var,
// auto-generated getter) — used by the provider vault page to show a live
// "Authorized" / "Not authorized" status instead of a context-free button.
app.get("/provider/vault-agent/:vaultAddress", async (req, res) => {
  try {
    if (!isAddress(req.params.vaultAddress)) {
      return res.status(400).json({ ok: false, reason: "Not a valid address" });
    }
    const agent = await readClient.readContract({
      address: req.params.vaultAddress as `0x${string}`,
      abi: vaultAgentAbi,
      functionName: "agent",
    });
    res.json({ ok: true, agent });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// --- Claim submission: the full pipeline ---
// Body: { policyId, identifier, peril, lat, lng, claimer, imageBase64?, imageMime? }
// imageBase64 is required for verified-mode policies only; area mode has no photo.
app.post("/claim", async (req, res) => {
  try {
    const { policyId, identifier, peril, lat, lng, claimer, imageBase64, imageMime } = req.body;
    if (!policyId || !identifier || !peril || lat == null || lng == null || !claimer) {
      return res.status(400).json({ ok: false, reason: "Missing required fields" });
    }
    const mode = await getPolicyMode(policyId);
    if (mode === "verified" && !imageBase64) {
      return res.status(400).json({ ok: false, reason: "This policy requires a damage photo" });
    }
    const outcome = await runClaim({
      policyId, identifier, peril,
      coords: { lat: Number(lat), lng: Number(lng) },
      claimer,
      imageBytes: imageBase64 ? Buffer.from(imageBase64, "base64") : undefined,
      imageMime: imageMime ?? "image/jpeg",
      mode,
    });
    res.json(outcome);
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

// --- x402 verification-as-a-service (currently free) ---
// The payment gate is disabled: the x402 setup above is fully wired, so
// re-enable metering by adding `gateway.require(VERIFY_PRICE),` back as the
// second argument below. While it's off, `req.payment` is undefined and the
// response carries no `payment` field. Body: { peril, lat, lng }
app.post("/verify", async (req, res) => {
  try {
    const { peril, lat, lng } = req.body as { peril?: string; lat?: number; lng?: number };
    if (!peril || lat == null || lng == null) {
      return res.status(400).json({ ok: false, reason: "Need peril, lat, lng" });
    }
    const result = await verifyPeril(peril as any, { lat: Number(lat), lng: Number(lng) });
    // Echo settlement details so the caller can reconcile what they paid for.
    const payment = (req as unknown as PaymentRequest).payment;
    res.json({
      ...result,
      payment: payment && {
        payer: payment.payer,
        amount: payment.amount,
        network: payment.network,
        transaction: payment.transaction,
      },
    });
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => console.log(`Mascot agent on :${port}`));
