// Orchestrator — runs the relevant real oracles for a peril and forms a verdict.
// Consensus rule: a peril is VERIFIED if at least one authoritative source confirms
// an active event near the claim. (Earthquake requires USGS or GDACS; weather/flood/
// wildfire draw on GDACS + EONET + Open-Meteo.) This mirrors Nion's multi-oracle check.
import { Coords, Peril, OracleHit, VerificationResult } from "./types.js";
import { checkUSGS } from "./usgs.js";
import { checkGDACS } from "./gdacs.js";
import { checkEONET } from "./eonet.js";
import { checkOpenMeteo } from "./openmeteo.js";

// Which sources apply to each peril.
function sourcesFor(peril: Peril, coords: Coords): Promise<OracleHit>[] {
  switch (peril) {
    case "earthquake":
      return [checkUSGS(coords), checkGDACS(coords, peril)];
    case "wildfire":
      return [checkGDACS(coords, peril), checkEONET(coords, peril)];
    case "flood":
      return [checkGDACS(coords, peril), checkEONET(coords, peril), checkOpenMeteo(coords, peril)];
    case "weather":
      return [checkGDACS(coords, peril), checkEONET(coords, peril), checkOpenMeteo(coords, peril)];
  }
}

export async function verifyPeril(peril: Peril, coords: Coords): Promise<VerificationResult> {
  const hits = await Promise.all(sourcesFor(peril, coords));
  const confirmedBy = hits.filter((h) => h.matched).map((h) => h.source);
  // Verified when any authoritative source confirms. For a stricter demo you can
  // require >= 2 confirmations; kept at >=1 so single-source real events still pass.
  const verified = confirmedBy.length >= 1;
  return { peril, coords, verified, hits, confirmedBy };
}
