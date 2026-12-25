import { CITIES } from "./cities.js";
import { breathIndex, compassFromDeg } from "./score.js";

function asList(payload) {
  return Array.isArray(payload) ? payload : [payload];
}

// Pipeline output: model-corrected PM2.5 plus warming per city.
// Written by `uv run python -m wbi.cli live` in pipeline/.
async function loadDerived() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}derived/world.json`, { cache: "no-store" });
    if (!res.ok) return null;
    const payload = await res.json();
    return payload.cities?.length ? payload : null;
  } catch {
    return null;
  }
}

async function loadRawLive() {
  const lats = CITIES.map((city) => city.lat).join(",");
  const lons = CITIES.map((city) => city.lon).join(",");
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=pm2_5,pm10,us_aqi&timezone=auto`;
  const windUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=wind_speed_10m,wind_direction_10m&timezone=auto`;

  const [airRes, windRes] = await Promise.all([fetch(airUrl), fetch(windUrl)]);
  if (!airRes.ok || !windRes.ok) {
    throw new Error("Open-Meteo did not return world readings.");
  }

  const air = asList(await airRes.json());
  const wind = asList(await windRes.json());

  return CITIES.flatMap((city, i) => {
    const pm25 = air[i]?.current?.pm2_5;
    const windKmh = wind[i]?.current?.wind_speed_10m;
    // A city with no reading is left out rather than ranked as clean air.
    if (pm25 == null || windKmh == null) return [];
    return [{
      ...city,
      pm25,
      pm10: air[i].current.pm10,
      aqi: air[i].current.us_aqi,
      windKmh,
      windFrom: compassFromDeg(wind[i].current.wind_direction_10m ?? 0),
      breath: breathIndex(pm25, windKmh),
      observedAt: air[i].current.time ?? "",
    }];
  }).sort((a, b) => b.breath - a.breath);
}

export async function loadWorldReadings() {
  const derived = await loadDerived();
  if (derived) {
    return { cities: derived.cities, model: derived.model, generatedAt: derived.generatedAt };
  }
  return { cities: await loadRawLive(), model: null, generatedAt: null };
}
