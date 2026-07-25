import "dotenv/config";
import express from "express";
import cors from "cors";
import { runClaim } from "./pipeline.js";
import { verifyPeril } from "./oracles/verify.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));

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

// --- x402 verification-as-a-service (paid endpoint for other agents) ---
// For now this returns the verdict; x402 payment middleware is layered next.
// Body: { peril, lat, lng }
app.post("/verify", async (req, res) => {
  try {
    const { peril, lat, lng } = req.body;
    if (!peril || lat == null || lng == null) {
      return res.status(400).json({ ok: false, reason: "Need peril, lat, lng" });
    }
    const result = await verifyPeril(peril, { lat: Number(lat), lng: Number(lng) });
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ ok: false, reason: e.message });
  }
});

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => console.log(`Mascot agent on :${port}`));
