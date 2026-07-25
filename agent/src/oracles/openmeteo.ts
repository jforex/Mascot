// Open-Meteo oracle — real, free, no key. Current severe-weather signals for a location.
// Used to corroborate "weather" and "flood" perils (heavy rain, high wind).
import { Coords, OracleHit, Peril } from "./types.js";

export async function checkOpenMeteo(coords: Coords, peril: Peril): Promise<OracleHit> {
  if (peril !== "weather" && peril !== "flood") {
    return { source: "OpenMeteo", peril, matched: false, detail: "peril not weather-based" };
  }
  const params = new URLSearchParams({
    latitude: String(coords.lat),
    longitude: String(coords.lng),
    current: "wind_speed_10m,precipitation,weather_code",
    hourly: "precipitation",
    past_days: "7",
    forecast_days: "1",
  });
  const url = `https://api.open-meteo.com/v1/forecast?${params}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`OpenMeteo ${res.status}`);
    const data = await res.json();
    const wind = data.current?.wind_speed_10m ?? 0; // km/h
    const precipNow = data.current?.precipitation ?? 0; // mm
    const hourly: number[] = data.hourly?.precipitation ?? [];
    const precip7d = hourly.reduce((s, v) => s + (v || 0), 0);

    // Thresholds: storm-force wind, or heavy accumulated rain (flood signal).
    const stormWind = wind >= 60;
    const heavyRain = peril === "flood" ? precip7d >= 120 : precipNow >= 15;

    if (peril === "weather" && stormWind) {
      return { source: "OpenMeteo", peril, matched: true, detail: `Wind ${wind} km/h`, magnitude: wind };
    }
    if (peril === "flood" && heavyRain) {
      return { source: "OpenMeteo", peril, matched: true, detail: `7-day rain ${precip7d.toFixed(0)}mm`, magnitude: precip7d };
    }
    return { source: "OpenMeteo", peril, matched: false, detail: `wind ${wind}km/h, 7d rain ${precip7d.toFixed(0)}mm` };
  } catch (e: any) {
    return { source: "OpenMeteo", peril, matched: false, detail: `error: ${e.message}` };
  }
}
