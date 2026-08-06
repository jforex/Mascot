// Shared oracle types. Every source returns a normalized OracleHit for a location + peril.

export type Peril = "flood" | "wildfire" | "earthquake" | "weather";

export interface Coords {
  lat: number;
  lng: number;
}

export interface OracleHit {
  source: string;        // "USGS", "GDACS", "EONET", "OpenMeteo"
  peril: Peril;
  matched: boolean;      // did this source confirm an active event near the claim?
  detail: string;        // human-readable summary
  distanceKm?: number;   // nearest event distance, if applicable
  magnitude?: number;    // event magnitude/severity, if applicable
  eventDate?: string;    // ISO date of the event
  eventId?: string;      // source's own event identifier, if it has one (USGS
                          // feature id, GDACS eventid, EONET properties.id).
                          // Open-Meteo has no event catalog — it's a live
                          // signal check, not a discrete event — so it never
                          // sets this.
}

// The single event a claim gets anchored to, chosen from among the matching
// hits that have both an eventId and eventDate (see verify.ts for how it's
// picked). Null when nothing matched with a real event identity — e.g. a
// flood/weather claim that only Open-Meteo's live signal confirmed.
export interface MatchedEvent {
  source: string;
  eventId: string;
  eventDate: string;
}

export interface VerificationResult {
  peril: Peril;
  coords: Coords;
  verified: boolean;             // consensus across sources (unchanged rule)
  hits: OracleHit[];             // all source results (for the audit trail)
  confirmedBy: string[];         // sources that matched
  matchedEvent: MatchedEvent | null; // the specific event a claim anchors to
  withinFilingWindow: boolean;   // is matchedEvent's date within FILING_WINDOW_DAYS of now?
}

// Haversine distance in km between two coordinates.
export function distanceKm(a: Coords, b: Coords): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Recency window: only events within this many days count as "active" when a
// source is scanning its feed for candidates. This is intentionally shorter
// than FILING_WINDOW_DAYS below — sources look for events that are still
// current; the filing window separately governs how long a claimant then has
// to actually file against one of those events.
export const RECENT_DAYS = 14;
// Match radius: an event within this many km of the claim counts.
export const MATCH_RADIUS_KM = 150;

// Filing window: a claim is only payable if the specific matched event's date
// is within this many days of "now" (checked in verify.ts, not per-source).
// 30 days gives real claimants — who may have limited connectivity, be
// displaced, or need time to gather their identifier — a reasonable window
// to file after a real disaster, while still closing the fraud gap where
// unrelated pre-existing damage gets waved through by a recent-but-unrelated
// event happening to be nearby. Tune here if 30 doesn't fit your program.
export const FILING_WINDOW_DAYS = 30;

export function isRecent(iso: string, days = RECENT_DAYS): boolean {
  const t = new Date(iso).getTime();
  return Date.now() - t <= days * 24 * 3600 * 1000;
}

export function withinDays(iso: string, days: number): boolean {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  const diff = Date.now() - t;
  return diff >= 0 && diff <= days * 24 * 3600 * 1000;
}
