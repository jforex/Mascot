import { verifyPeril } from "./verify.js";

// Test against known coordinates. Earthquake test uses a seismically active zone.
const cases: { name: string; peril: any; coords: any }[] = [
  { name: "Tokyo (earthquake zone)", peril: "earthquake", coords: { lat: 35.68, lng: 139.69 } },
  { name: "California (wildfire/quake)", peril: "wildfire", coords: { lat: 38.5, lng: -122.5 } },
  { name: "Bangladesh delta (flood)", peril: "flood", coords: { lat: 23.7, lng: 90.4 } },
  { name: "Philippines (storm)", peril: "weather", coords: { lat: 13.0, lng: 122.0 } },
];

for (const c of cases) {
  const r = await verifyPeril(c.peril, c.coords);
  console.log(`\n=== ${c.name} [${c.peril}] ===`);
  console.log(`verified: ${r.verified}  confirmedBy: [${r.confirmedBy.join(", ")}]`);
  for (const h of r.hits) {
    console.log(`  ${h.source.padEnd(10)} matched=${h.matched}  ${h.detail}${h.distanceKm != null ? ` (${h.distanceKm}km)` : ""}${h.eventId ? ` [id=${h.eventId}]` : ""}`);
  }
  if (r.matchedEvent) {
    console.log(`  -> anchors to: ${r.matchedEvent.source} #${r.matchedEvent.eventId} (${r.matchedEvent.eventDate}), withinFilingWindow=${r.withinFilingWindow}`);
  } else {
    console.log(`  -> no anchorable event (matchedEvent: null)`);
  }
}
