import { fractalLine, fractalRing, riverBranches } from "./fractal.js";

function labPoint(city, lat, lon, scale = 9) {
  return {
    x: (lon - city.lon) * scale,
    z: -(lat - city.lat) * scale,
  };
}

export function waterColor(score) {
  if (score == null) return 0x6f93a8;
  if (score >= 70) return 0xc45c4a;
  if (score >= 45) return 0xe07a45;
  if (score >= 25) return 0xe2b56a;
  return 0x7fb0c8;
}

export function waterBand(score) {
  if (score == null) return "No chemistry reading";
  if (score >= 70) return "Severely polluted";
  if (score >= 45) return "Polluted";
  if (score >= 25) return "Stressed";
  return "Cleaner water";
}

export async function loadWaterBodies() {
  const res = await fetch(`${import.meta.env.BASE_URL}derived/water-bodies.json`, { cache: "no-store" });
  if (!res.ok) throw new Error("Water bodies did not load.");
  return res.json();
}

export async function loadWaterQuality() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}derived/water.json`, { cache: "no-store" });
    if (!res.ok) return { cities: {} };
    return res.json();
  } catch {
    return { cities: {} };
  }
}

function parseCsv(text) {
  const lines = text.trim().split(/\n/);
  if (lines.length < 2) return [];
  const header = lines[0].split(",");
  return lines.slice(1).map((line) => {
    const cols = line.split(",");
    return Object.fromEntries(header.map((key, i) => [key, cols[i]]));
  });
}

function latestValue(rows, names) {
  const hits = rows.filter((row) => names.some((name) => (row.CharacteristicName || "").toLowerCase().includes(name)));
  const numeric = hits
    .map((row) => Number(row.ResultMeasureValue))
    .filter((value) => Number.isFinite(value));
  return numeric.length ? numeric[0] : null;
}

function scoreFromChemistry({ dissolvedOxygen, bod, nitrate, ph }) {
  const parts = [];
  if (dissolvedOxygen != null) parts.push(Math.max(0, Math.min(100, (8 - dissolvedOxygen) * 16)));
  if (bod != null) parts.push(Math.max(0, Math.min(100, bod * 12)));
  if (nitrate != null) parts.push(Math.max(0, Math.min(100, nitrate * 6)));
  if (ph != null) parts.push(Math.max(0, Math.min(100, Math.abs(ph - 7.2) * 28)));
  if (!parts.length) return null;
  return parts.reduce((sum, value) => sum + value, 0) / parts.length;
}

export async function loadLiveWaterQuality(city) {
  const pad = 0.35;
  const bbox = `${city.lon - pad},${city.lat - pad},${city.lon + pad},${city.lat + pad}`;
  const url = `https://www.waterqualitydata.us/data/Result/search?bBox=${bbox}&mimeType=csv&zip=no&sampleMedia=Water&startDateLo=01-01-2020`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const rows = parseCsv(await res.text());
    if (!rows.length) return null;
    const chemistry = {
      site: rows[0].MonitoringLocationIdentifier || "WQP site",
      do: latestValue(rows, ["dissolved oxygen"]),
      bod: latestValue(rows, ["biochemical oxygen", "bod"]),
      no3: latestValue(rows, ["nitrate"]),
      ph: latestValue(rows, ["ph"]),
      source: "Water Quality Portal",
    };
    chemistry.score = scoreFromChemistry({
      dissolvedOxygen: chemistry.do,
      bod: chemistry.bod,
      nitrate: chemistry.no3,
      ph: chemistry.ph,
    });
    return chemistry.score == null ? null : chemistry;
  } catch {
    return null;
  }
}

export async function loadRiverFlow(city) {
  const url = `https://flood-api.open-meteo.com/v1/flood?latitude=${city.lat}&longitude=${city.lon}&daily=river_discharge`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const payload = await res.json();
  const values = payload.daily?.river_discharge ?? [];
  const latest = [...values].reverse().find((value) => value != null);
  return latest ?? null;
}

function toLocal(city, coords) {
  return coords.map(([lon, lat]) => labPoint(city, lat, lon));
}

export function fractalBodies(city, bodies) {
  const source = bodies?.length ? bodies : [{
    kind: "drain",
    name: "Unmapped drainage",
    coords: [
      [city.lon - 0.18, city.lat + 0.12],
      [city.lon - 0.04, city.lat + 0.03],
      [city.lon + 0.08, city.lat - 0.02],
      [city.lon + 0.2, city.lat - 0.14],
    ],
  }];

  return source.map((body) => {
    const local = toLocal(city, body.coords);
    if (body.kind === "lake") {
      return { ...body, path: fractalRing(local, 3, 0.16), branches: [] };
    }
    const path = fractalLine(local, 3, 0.2);
    return {
      ...body,
      path,
      branches: body.kind === "river" || body.kind === "drain" ? riverBranches(path, 5) : [],
    };
  });
}
