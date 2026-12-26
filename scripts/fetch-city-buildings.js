const cities = JSON.parse(await Bun.file("data/cities.json").text());
const existing = await Bun.file("public/derived/city-buildings.json").json().catch(() => ({ cities: {} }));
const endpoints = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

function heightOf(tags = {}) {
  const raw = tags.height || tags["building:height"];
  if (raw) {
    const meters = Number(String(raw).replace(/m/i, "").trim());
    if (Number.isFinite(meters) && meters > 1) return Math.min(meters, 420);
  }
  const levels = Number(tags["building:levels"]);
  if (Number.isFinite(levels) && levels > 0) return Math.min(levels * 3.2, 420);
  return 9;
}

function area(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return Math.abs(sum) / 2;
}

function simplify(ring, maxPoints = 14) {
  if (ring.length <= maxPoints) return ring;
  const step = (ring.length - 1) / (maxPoints - 1);
  const out = [];
  for (let i = 0; i < maxPoints; i += 1) out.push(ring[Math.round(i * step)]);
  return out;
}

async function overpass(query) {
  let lastError = null;
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": "WROOM/0.1 (research city model)",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(35000),
      });
      if (!res.ok) throw new Error(`${endpoint} ${res.status}`);
      return res.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function buildingsFrom(payload) {
  const nodes = new Map();
  for (const el of payload.elements || []) {
    if (el.type === "node") nodes.set(el.id, [Number(el.lon.toFixed(6)), Number(el.lat.toFixed(6))]);
  }
  const buildings = [];
  for (const el of payload.elements || []) {
    if (el.type !== "way" || !el.nodes || el.nodes.length < 4) continue;
    const ring = el.nodes.map((id) => nodes.get(id)).filter(Boolean);
    if (ring.length < 4) continue;
    const first = ring[0];
    const last = ring.at(-1);
    if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
    buildings.push({
      id: el.id,
      name: el.tags?.name || "",
      kind: el.tags?.building || "yes",
      height: heightOf(el.tags),
      ring: simplify(ring),
      area: area(ring),
    });
  }
  return buildings
    .sort((a, b) => b.area - a.area)
    .slice(0, 1400)
    .map(({ area: _area, ...building }) => building);
}

const out = {
  generatedAt: new Date().toISOString(),
  source: "OpenStreetMap building footprints via Overpass, © OpenStreetMap contributors",
  cities: { ...(existing.cities || {}) },
};

async function save() {
  out.generatedAt = new Date().toISOString();
  await Bun.write("public/derived/city-buildings.json", JSON.stringify(out));
}

for (const city of cities) {
  if (out.cities[city.id]?.count > 0) {
    console.log(city.id, "kept", out.cities[city.id].count);
    continue;
  }
  const dLat = 0.011;
  const dLon = 0.011 / Math.max(0.35, Math.cos((city.lat * Math.PI) / 180));
  const south = city.lat - dLat;
  const north = city.lat + dLat;
  const west = city.lon - dLon;
  const east = city.lon + dLon;
  const query = `[out:json][timeout:45];way["building"](${south},${west},${north},${east});out body;>;out skel qt;`;
  process.stdout.write(`${city.id} `);
  try {
    const payload = await overpass(query);
    const buildings = buildingsFrom(payload);
    out.cities[city.id] = { count: buildings.length, buildings };
    console.log(buildings.length);
  } catch (error) {
    out.cities[city.id] = { count: 0, buildings: [], error: String(error.message || error) };
    console.log("failed", error.message || error);
  }
  await save();
  await Bun.sleep(800);
}

await Bun.write("public/derived/city-buildings.json", JSON.stringify(out));
const counts = Object.values(out.cities).map((row) => row.count);
console.log({
  cities: counts.length,
  withBuildings: counts.filter((n) => n > 0).length,
  total: counts.reduce((sum, n) => sum + n, 0),
  bytes: Bun.file("public/derived/city-buildings.json").size,
});
