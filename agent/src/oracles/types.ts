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
}

export interface VerificationResult {
  peril: Peril;
  coords: Coords;
  verified: boolean;     // consensus across sources
  hits: OracleHit[];     // all source results (for the audit trail)
  confirmedBy: string[]; // sources that matched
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

// Recency window: only events within this many days count as "active".
export const RECENT_DAYS = 14;
// Match radius: an event within this many km of the claim counts.
export const MATCH_RADIUS_KM = 150;

export function isRecent(iso: string, days = RECENT_DAYS): boolean {
  const t = new Date(iso).getTime();
  return Date.now() - t <= days * 24 * 3600 * 1000;
}
