const cities = JSON.parse(await Bun.file("data/cities.json").text());
const files = [
  ["BOD7", "data/water/BOD7_GRQA.csv"],
  ["CODMn", "data/water/CODMn_GRQA.csv"],
  ["CODCr", "data/water/CODCr_GRQA.csv"],
  ["DIN", "data/water/DIN_GRQA.csv"],
  ["TIN", "data/water/TIN_GRQA.csv"],
  ["BOD5", "data/water/BOD5_GRQA.csv"],
  ["DO", "data/water/DO_GRQA.csv"],
  ["NO3N", "data/water/NO3N_GRQA.csv"],
  ["pH", "data/water/pH_GRQA.csv"],
];

function nearestCity(lat, lon, maxDeg = 1.5) {
  let best = null;
  for (const city of cities) {
    const d = Math.hypot(lat - city.lat, lon - city.lon);
    if (d <= maxDeg && (!best || d < best.d)) best = { city, d };
  }
  return best;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function scoreFromChemistry(chem) {
  const parts = [];
  if (chem.do != null) parts.push(Math.max(0, Math.min(100, (8 - chem.do) * 16)));
  if (chem.bod != null) parts.push(Math.max(0, Math.min(100, chem.bod * 12)));
  if (chem.cod != null) parts.push(Math.max(0, Math.min(100, (chem.cod - 4) * 2.2)));
  if (chem.din != null) parts.push(Math.max(0, Math.min(100, chem.din * 12)));
  if (chem.no3 != null) parts.push(Math.max(0, Math.min(100, chem.no3 * 6)));
  if (chem.ph != null) parts.push(Math.max(0, Math.min(100, Math.abs(chem.ph - 7.2) * 28)));
  if (!parts.length) return null;
  return parts.reduce((sum, value) => sum + value, 0) / parts.length;
}

const buckets = Object.fromEntries(cities.map((city) => [city.id, {
  site: null,
  siteName: null,
  values: {},
}]));

for (const [param, path] of files) {
  if (!(await Bun.file(path).exists())) {
    console.log("skip missing", param);
    continue;
  }
  const text = await Bun.file(path).text();
  const lines = text.split(/\n/);
  const header = lines[0].split(";");
  const latIdx = header.indexOf("lat_wgs84");
  const lonIdx = header.indexOf("lon_wgs84");
  const valIdx = header.indexOf("obs_value");
  const siteIdx = header.indexOf("site_id");
  const nameIdx = header.indexOf("site_name");
  const dateIdx = header.indexOf("obs_date");
  let kept = 0;
  for (const line of lines.slice(1)) {
    if (!line) continue;
    const cols = line.split(";");
    const lat = Number(cols[latIdx]);
    const lon = Number(cols[lonIdx]);
    const value = Number(cols[valIdx]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(value)) continue;
    const hit = nearestCity(lat, lon);
    if (!hit) continue;
    const bucket = buckets[hit.city.id];
    bucket.values[param] ??= [];
    bucket.values[param].push({ value, date: cols[dateIdx] || "", site: cols[siteIdx], name: cols[nameIdx] });
    kept += 1;
  }
  console.log(param, "near cities", kept);
}

const out = {
  generatedAt: new Date().toISOString(),
  source: "GRQA v1.1 parameter CSVs from Zenodo record 5101057",
  cities: {},
};

for (const city of cities) {
  const bucket = buckets[city.id];
  const latest = (param) => {
    const rows = bucket.values[param] || [];
    if (!rows.length) return null;
    const recent = rows.filter((row) => (row.date || "") >= "2010-01-01");
    const mid = rows.filter((row) => (row.date || "") >= "2005-01-01");
    const pool = recent.length ? recent : (mid.length ? mid : rows);
    const values = pool.map((row) => row.value).sort((a, b) => a - b);
    const newest = pool.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    return { ...newest, value: values[Math.floor(values.length / 2)] };
  };
  const bodRow = latest("BOD5") || latest("BOD7");
  const codRow = latest("CODCr") || latest("CODMn");
  const dinRow = latest("DIN") || latest("TIN");
  const doRow = latest("DO");
  const no3Row = latest("NO3N");
  const phRow = latest("pH");
  const site = bodRow || codRow || dinRow || doRow || no3Row || phRow;
  const chemistry = {
    site: site?.name || site?.site || null,
    do: doRow?.value ?? null,
    bod: bodRow?.value ?? null,
    cod: codRow?.value ?? null,
    din: dinRow?.value ?? null,
    no3: no3Row?.value ?? null,
    ph: phRow?.value ?? null,
    observedAt: site?.date || null,
  };
  chemistry.score = scoreFromChemistry(chemistry);
  if (chemistry.score != null) out.cities[city.id] = chemistry;
  console.log(city.id, chemistry.score?.toFixed?.(1) ?? null, chemistry.site, Object.keys(bucket.values).join(","));
}

try {
  const previous = JSON.parse(await Bun.file("public/derived/water.json").text());
  for (const [id, chemistry] of Object.entries(previous.cities || {})) {
    if (!out.cities[id] && chemistry?.score != null) out.cities[id] = chemistry;
  }
} catch {}

await Bun.write("public/derived/water.json", JSON.stringify(out, null, 2));
console.log("cities with chemistry", Object.keys(out.cities).length);
