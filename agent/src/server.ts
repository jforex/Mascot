import "dotenv/config";
import express from "express";
import cors from "cors";
import { createGatewayMiddleware } from "@circle-fin/x402-batching/server";
import type { PaymentRequest } from "@circle-fin/x402-batching/server";
import { runClaim } from "./pipeline.js";
import { verifyPeril } from "./oracles/verify.js";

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

// --- Claim submission: the full pipeline ---
// Body: { policyId, identifier, peril, lat, lng, claimer, imageBase64, imageMime }
app.post("/claim", async (req, res) => {
  try {
    const { policyId, identifier, peril, lat, lng, claimer, imageBase64, imageMime } = req.body;
    if (!policyId || !identifier || !peril || lat == null || lng == null || !claimer || !imageBase64) {
      return res.status(400).json({ ok: false, reason: "Missing required fields" });
    }
    const outcome = await runClaim({
      policyId, identifier, peril,
      coords: { lat: Number(lat), lng: Number(lng) },
      claimer,
      imageBytes: Buffer.from(imageBase64, "base64"),
      imageMime: imageMime ?? "image/jpeg",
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
