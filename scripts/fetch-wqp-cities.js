const cities = JSON.parse(await Bun.file("data/cities.json").text());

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
  const numeric = hits.map((row) => Number(row.ResultMeasureValue)).filter((value) => Number.isFinite(value));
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

const existing = JSON.parse(await Bun.file("public/derived/water.json").text());
const out = { ...existing, generatedAt: new Date().toISOString(), source: existing.source || "WQP", cities: { ...existing.cities } };

for (const city of cities) {
  const pad = 0.35;
  const bbox = `${city.lon - pad},${city.lat - pad},${city.lon + pad},${city.lat + pad}`;
  const url = `https://www.waterqualitydata.us/data/Result/search?bBox=${bbox}&mimeType=csv&zip=no&sampleMedia=Water&startDateLo=01-01-2022`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(45000) });
    const text = await res.text();
    const rows = parseCsv(text);
    const chemistry = {
      site: rows[0]?.MonitoringLocationIdentifier || null,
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
    if (chemistry.score != null) out.cities[city.id] = chemistry;
    console.log(city.id, res.status, rows.length, chemistry.score);
  } catch (error) {
    console.log(city.id, "ERR", error.message);
  }
}

await Bun.write("public/derived/water.json", JSON.stringify(out, null, 2));
console.log("cities with chemistry", Object.keys(out.cities).length);
