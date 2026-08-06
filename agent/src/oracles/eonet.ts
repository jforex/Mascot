// NASA EONET oracle — real, free, no key. Wildfires + severe storms.
// https://eonet.gsfc.nasa.gov/api/v3/events/geojson
import { Coords, OracleHit, Peril, distanceKm, isRecent, MATCH_RADIUS_KM } from "./types.js";

const EONET_CATEGORY: Partial<Record<Peril, string>> = {
  wildfire: "wildfires",
  weather: "severeStorms",
  flood: "floods",
};

export async function checkEONET(coords: Coords, peril: Peril): Promise<OracleHit> {
  const category = EONET_CATEGORY[peril];
  if (!category) {
    return { source: "EONET", peril, matched: false, detail: "peril not tracked by EONET" };
  }
  const url = `https://eonet.gsfc.nasa.gov/api/v3/events/geojson?category=${category}&status=open&days=14`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`EONET ${res.status}`);
    const data = await res.json();
    const features: any[] = data.features ?? [];

    let best: { dist: number; f: any } | null = null;
    for (const f of features) {
      const g = f.geometry;
      if (!g) continue;
      // EONET geometry can be Point or Polygon; take first coordinate pair.
      let lng: number, lat: number;
      if (g.type === "Point") [lng, lat] = g.coordinates;
      else if (g.type === "Polygon") [lng, lat] = g.coordinates[0][0];
      else continue;
      const date = f.properties?.date;
      if (date && !isRecent(date)) continue;
      const dist = distanceKm(coords, { lat, lng });
      if (dist <= MATCH_RADIUS_KM && (!best || dist < best.dist)) best = { dist, f };
    }

    if (!best) {
      return { source: "EONET", peril, matched: false, detail: `No active ${peril} nearby` };
    }
    return {
      source: "EONET",
      peril,
      matched: true,
      detail: best.f.properties?.title ?? "active event",
      distanceKm: Math.round(best.dist),
      eventDate: best.f.properties?.date,
      eventId: best.f.properties?.id, // EONET event id, e.g. "EONET_22101" — lives in properties, not the geojson feature id
    };
  } catch (e: any) {
    return { source: "EONET", peril, matched: false, detail: `error: ${e.message}` };
  }
}
