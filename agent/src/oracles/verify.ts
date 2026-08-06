// Orchestrator — runs the relevant real oracles for a peril and forms a verdict.
// Consensus rule: a peril is VERIFIED if at least one authoritative source confirms
// an active event near the claim. (Earthquake requires USGS or GDACS; weather/flood/
// wildfire draw on GDACS + EONET + Open-Meteo.) This mirrors Nion's multi-oracle check.
//
// Anchoring rule (separate from the consensus rule above): claims don't just
// need "some recent peril nearby" — they anchor to one SPECIFIC matched event
// with a real source event ID and date (see MatchedEvent in types.ts). This
// closes the gap where unrelated pre-existing damage could ride along on an
// unrelated-but-nearby real disaster: the claim is now tied to a concrete,
// auditable event, and only payable within FILING_WINDOW_DAYS of that event's
// own date — not just "was anything active in the last RECENT_DAYS".
//
// Open-Meteo has no event catalog (it's a live wind/rain signal, not a
// discrete event), so it never contributes a matchedEvent — see openmeteo.ts.
// A claim that only Open-Meteo confirmed still passes `verified` (consensus
// rule unchanged) but anchors with matchedEvent: null.
import { Coords, Peril, OracleHit, VerificationResult, MatchedEvent, FILING_WINDOW_DAYS, withinDays } from "./types.js";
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

// Pick the single event a claim will anchor to, from among the matched hits
// that actually have an event identity. When more than one source has an
// eventId (e.g. USGS + GDACS both catalogued the same earthquake), prefer
// the most recent event date — the claimant's most defensible, most current
// justification — with source list order as a stable tiebreaker.
function pickMatchedEvent(hits: OracleHit[]): MatchedEvent | null {
  const candidates = hits.filter((h) => h.matched && h.eventId && h.eventDate);
  if (candidates.length === 0) return null;
  const best = candidates.reduce((a, b) => {
    const ta = new Date(a.eventDate!).getTime();
    const tb = new Date(b.eventDate!).getTime();
    return tb > ta ? b : a;
  });
  return { source: best.source, eventId: best.eventId!, eventDate: best.eventDate! };
}

export async function verifyPeril(peril: Peril, coords: Coords): Promise<VerificationResult> {
  const hits = await Promise.all(sourcesFor(peril, coords));
  const confirmedBy = hits.filter((h) => h.matched).map((h) => h.source);
  // Verified when any authoritative source confirms. For a stricter demo you can
  // require >= 2 confirmations; kept at >=1 so single-source real events still pass.
  const verified = confirmedBy.length >= 1;

  const matchedEvent = pickMatchedEvent(hits);
  const withinFilingWindow = matchedEvent ? withinDays(matchedEvent.eventDate, FILING_WINDOW_DAYS) : false;

  return { peril, coords, verified, hits, confirmedBy, matchedEvent, withinFilingWindow };
}
