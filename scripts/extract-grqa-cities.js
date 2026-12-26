import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { spawn } from "node:child_process";

const cities = JSON.parse(await Bun.file("data/cities.json").text());
const params = ["DO", "BOD", "BOD5", "NO3N", "pH", "TSS"];

function unzipList(zipPath, inner) {
  return new Promise((resolve, reject) => {
    const child = spawn("unzip", ["-p", zipPath, inner]);
    const rl = createInterface({ input: child.stdout });
    resolve({ child, rl });
    child.on("error", reject);
  });
}

function nearestCity(lat, lon) {
  let best = null;
  for (const city of cities) {
    const d = Math.hypot(lat - city.lat, lon - city.lon);
    if (d <= 0.45 && (!best || d < best.d)) best = { city, d };
  }
  return best;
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

const zipPath = "data/water/GRQA_data_v1.3.zip";
const listing = await new Promise((resolve, reject) => {
  const child = spawn("unzip", ["-Z1", zipPath]);
  let out = "";
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.on("close", (code) => (code === 0 ? resolve(out.trim().split("\n")) : reject(new Error("unzip list failed"))));
});

const cityStats = Object.fromEntries(cities.map((city) => [city.id, { site: null, values: {} }]));

for (const param of params) {
  const inner = listing.find((name) => name.endsWith(`${param}_GRQA.csv`) || name.endsWith(`${param}.csv`) || name.includes(`/${param}_`));
  if (!inner) {
    console.log("missing", param);
    continue;
  }
  console.log("reading", inner);
  const { rl } = await unzipList(zipPath, inner);
  let header = null;
  let latIdx = -1;
  let lonIdx = -1;
  let valIdx = -1;
  let siteIdx = -1;
  let dateIdx = -1;
  for await (const line of rl) {
    if (!header) {
      header = line.split(";");
      if (header.length < 4) header = line.split(",");
      const lower = header.map((h) => h.toLowerCase());
      latIdx = lower.findIndex((h) => h.includes("lat"));
      lonIdx = lower.findIndex((h) => h.includes("lon"));
      valIdx = lower.findIndex((h) => h.includes("obs_value") || h === "value" || h.includes("result"));
      siteIdx = lower.findIndex((h) => h.includes("site_id") || h.includes("site"));
      dateIdx = lower.findIndex((h) => h.includes("date"));
      continue;
    }
    const cols = line.split(header.length && line.includes(";") ? ";" : ",");
    const lat = Number(cols[latIdx]);
    const lon = Number(cols[lonIdx]);
    const value = Number(cols[valIdx]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(value)) continue;
    const hit = nearestCity(lat, lon);
    if (!hit) continue;
    const current = cityStats[hit.city.id].values[param];
    const date = cols[dateIdx] || "";
    if (!current || date > current.date) {
      cityStats[hit.city.id].values[param] = { value, date, site: cols[siteIdx] || param };
      cityStats[hit.city.id].site = cols[siteIdx] || cityStats[hit.city.id].site;
    }
  }
}

const out = { generatedAt: new Date().toISOString(), source: "GRQA v1.3", cities: {} };
for (const city of cities) {
  const values = cityStats[city.id].values;
  const chemistry = {
    site: cityStats[city.id].site,
    do: values.DO?.value ?? null,
    bod: values.BOD5?.value ?? values.BOD?.value ?? null,
    no3: values.NO3N?.value ?? null,
    ph: values.pH?.value ?? null,
    tss: values.TSS?.value ?? null,
  };
  chemistry.score = scoreFromChemistry({
    dissolvedOxygen: chemistry.do,
    bod: chemistry.bod,
    nitrate: chemistry.no3,
    ph: chemistry.ph,
  });
  if (chemistry.score != null) out.cities[city.id] = chemistry;
  console.log(city.id, chemistry.score, chemistry.site);
}

await Bun.write("public/derived/water.json", JSON.stringify(out, null, 2));
console.log("cities with chemistry", Object.keys(out.cities).length);
