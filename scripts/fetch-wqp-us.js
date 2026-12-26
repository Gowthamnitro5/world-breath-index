const cities = JSON.parse(await Bun.file("data/cities.json").text()).filter((city) =>
  ["newyork", "losangeles"].includes(city.id),
);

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

const out = JSON.parse(await Bun.file("public/derived/water.json").text());
out.cities = out.cities || {};

for (const city of cities) {
  const pad = 0.25;
  const bbox = `${city.lon - pad},${city.lat - pad},${city.lon + pad},${city.lat + pad}`;
  const url = `https://www.waterqualitydata.us/data/Result/search?bBox=${bbox}&mimeType=csv&zip=no&sampleMedia=Water&characteristicName=Dissolved%20oxygen%20(DO)&startDateLo=01-01-2024`;
  console.log("fetch", city.id);
  const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
  const rows = parseCsv(await res.text());
  const chemistry = {
    site: rows[0]?.MonitoringLocationIdentifier || null,
    do: latestValue(rows, ["dissolved oxygen"]),
    bod: null,
    no3: null,
    ph: null,
    source: "Water Quality Portal",
  };
  chemistry.score = scoreFromChemistry({ dissolvedOxygen: chemistry.do });
  console.log(city.id, res.status, rows.length, chemistry.do, chemistry.score, chemistry.site);
  if (chemistry.score != null) out.cities[city.id] = chemistry;
}

out.generatedAt = new Date().toISOString();
out.source = Object.keys(out.cities).length ? "Water Quality Portal + GRQA pending" : out.source;
await Bun.write("public/derived/water.json", JSON.stringify(out, null, 2));
