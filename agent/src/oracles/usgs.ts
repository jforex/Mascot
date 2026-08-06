// USGS earthquake oracle — real, free, no key.
// Docs: https://earthquake.usgs.gov/fdsnws/event/1/
import { Coords, OracleHit, distanceKm, MATCH_RADIUS_KM, RECENT_DAYS } from "./types.js";

export async function checkUSGS(coords: Coords): Promise<OracleHit> {
  const start = new Date(Date.now() - RECENT_DAYS * 86400000).toISOString().slice(0, 10);
  // Bounding box around the claim (~2° ≈ 220km) to limit results, then refine by distance.
  const params = new URLSearchParams({
    format: "geojson",
    starttime: start,
    minmagnitude: "4.0",
    latitude: String(coords.lat),
    longitude: String(coords.lng),
    maxradiuskm: String(MATCH_RADIUS_KM),
    orderby: "magnitude",
  });
  const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?${params}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`USGS ${res.status}`);
    const data = await res.json();
    const features: any[] = data.features ?? [];
    if (features.length === 0) {
      return { source: "USGS", peril: "earthquake", matched: false, detail: "No M4.0+ quake within range/period" };
    }
    const top = features[0];
    const [lng, lat] = top.geometry.coordinates;
    const dist = distanceKm(coords, { lat, lng });
    const mag = top.properties.mag;
    return {
      source: "USGS",
      peril: "earthquake",
      matched: true,
      detail: `M${mag} — ${top.properties.place}`,
      distanceKm: Math.round(dist),
      magnitude: mag,
      eventDate: new Date(top.properties.time).toISOString(),
      eventId: top.id, // USGS GeoJSON feature id, e.g. "us7000t37a"
    };
  } catch (e: any) {
    return { source: "USGS", peril: "earthquake", matched: false, detail: `error: ${e.message}` };
  }
}
