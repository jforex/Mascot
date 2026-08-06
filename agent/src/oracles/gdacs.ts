// GDACS oracle — real, free. One feed covers floods, cyclones, quakes, wildfires, droughts.
// Event list (geojson): https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH
import { Coords, OracleHit, Peril, distanceKm, isRecent, MATCH_RADIUS_KM } from "./types.js";

// Map our peril to GDACS event types.
const GDACS_TYPE: Record<Peril, string[]> = {
  flood: ["FL"],
  wildfire: ["WF"],
  earthquake: ["EQ"],
  weather: ["TC"], // tropical cyclone / storm
};

export async function checkGDACS(coords: Coords, peril: Peril): Promise<OracleHit> {
  const url = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ,TC,FL,WF,VO,DR";
  try {
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`GDACS ${res.status}`);
    const data = await res.json();
    const features: any[] = data.features ?? [];
    const wantTypes = GDACS_TYPE[peril];

    let best: { dist: number; f: any } | null = null;
    for (const f of features) {
      const p = f.properties ?? {};
      if (!wantTypes.includes(p.eventtype)) continue;
      const g = f.geometry;
      if (!g?.coordinates) continue;
      const [lng, lat] = g.coordinates;
      const date = p.fromdate ?? p.datemodified;
      if (date && !isRecent(date)) continue;
      const dist = distanceKm(coords, { lat, lng });
      if (dist <= MATCH_RADIUS_KM && (!best || dist < best.dist)) best = { dist, f };
    }

    if (!best) {
      return { source: "GDACS", peril, matched: false, detail: `No active ${peril} event nearby` };
    }
    const p = best.f.properties;
    return {
      source: "GDACS",
      peril,
      matched: true,
      detail: `${p.eventname ?? p.htmldescription ?? p.eventtype} (alert: ${p.alertlevel})`,
      distanceKm: Math.round(best.dist),
      eventDate: p.fromdate,
      eventId: p.eventid != null ? String(p.eventid) : undefined, // GDACS numeric eventid, e.g. 1001297
    };
  } catch (e: any) {
    return { source: "GDACS", peril, matched: false, detail: `error: ${e.message}` };
  }
}
