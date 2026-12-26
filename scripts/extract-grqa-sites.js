async function latestSites(path, field) {
  const text = await Bun.file(path).text();
  const lines = text.split(/\n/);
  const header = lines[0].split(";");
  const idx = Object.fromEntries(header.map((name, i) => [name, i]));
  const sites = new Map();
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(";");
    if (cols.length < 8) continue;
    const value = Number(cols[idx.obs_value]);
    const lat = Number(cols[idx.lat_wgs84]);
    const lon = Number(cols[idx.lon_wgs84]);
    if (!Number.isFinite(value) || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const id = cols[idx.site_id] || `${lat.toFixed(3)},${lon.toFixed(3)}`;
    const date = cols[idx.obs_date] || "";
    const prev = sites.get(id);
    if (prev && prev.date > date) continue;
    sites.set(id, {
      id,
      name: cols[idx.site_name] || id,
      country: cols[idx.site_country] || "",
      lat,
      lon,
      date,
      [field]: value,
    });
  }
  return sites;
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

const files = [
  ["data/water/DO_GRQA.csv", "do"],
  ["data/water/NO3N_GRQA.csv", "no3"],
  ["data/water/pH_GRQA.csv", "ph"],
  ["data/water/BOD5_GRQA.csv", "bod"],
];

const merged = new Map();
for (const [path, field] of files) {
  console.log("reading", path);
  const sites = await latestSites(path, field);
  console.log(field, sites.size);
  for (const site of sites.values()) {
    const prev = merged.get(site.id) || {
      id: site.id,
      name: site.name,
      country: site.country,
      lat: site.lat,
      lon: site.lon,
      date: site.date,
    };
    prev[field] = site[field];
    if (site.date > (prev.date || "")) prev.date = site.date;
    merged.set(site.id, prev);
  }
}

const stations = [...merged.values()].map((site) => ({
  ...site,
  score: scoreFromChemistry({
    dissolvedOxygen: site.do ?? null,
    bod: site.bod ?? null,
    nitrate: site.no3 ?? null,
    ph: site.ph ?? null,
  }),
})).filter((site) => site.score != null);

await Bun.write("data/water/grqa-sites.json", JSON.stringify({
  generatedAt: new Date().toISOString(),
  source: "GRQA latest dissolved oxygen, nitrate, pH, and BOD5 by station",
  stations,
}));
console.log("stations", stations.length, "bytes", Bun.file("data/water/grqa-sites.json").size);
