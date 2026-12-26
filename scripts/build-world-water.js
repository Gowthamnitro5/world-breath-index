import { fractalLine, fractalRing } from "../src/fractal.js";

const rivers = JSON.parse(await Bun.file("data/water/ne_10m_rivers_lake_centerlines.geojson").text());
const lakes = JSON.parse(await Bun.file("data/water/ne_10m_lakes.geojson").text());
const chemistry = JSON.parse(await Bun.file("data/water/grqa-sites.json").text());
const stationGrid = new Map();
for (const site of chemistry.stations) {
  const key = `${Math.floor(site.lat)}:${Math.floor(site.lon)}`;
  if (!stationGrid.has(key)) stationGrid.set(key, []);
  stationGrid.get(key).push(site);
}

function linesOf(feature) {
  if (feature.geometry.type === "LineString") return [feature.geometry.coordinates];
  if (feature.geometry.type === "MultiLineString") return feature.geometry.coordinates;
  return [];
}

function ringsOf(feature) {
  if (feature.geometry.type === "Polygon") return [feature.geometry.coordinates[0]];
  if (feature.geometry.type === "MultiPolygon") return feature.geometry.coordinates.map((poly) => poly[0]);
  return [];
}

function simplify(coords, maxPoints = 36) {
  if (coords.length <= maxPoints) return coords;
  const step = (coords.length - 1) / (maxPoints - 1);
  const out = [];
  for (let i = 0; i < maxPoints; i += 1) out.push(coords[Math.round(i * step)]);
  return out;
}

function toXY(coords) {
  return coords.map(([lon, lat]) => ({ x: lon, z: -lat, lat, lon }));
}

function fromXY(points) {
  return points.map((point) => [
    Number((point.lon ?? point.x).toFixed(3)),
    Number((point.lat ?? -point.z).toFixed(3)),
  ]);
}

function centroid(path) {
  const mid = path[Math.floor(path.length / 2)];
  return { lon: mid[0], lat: mid[1] };
}

function nearestStation(lat, lon) {
  let best = null;
  const lat0 = Math.floor(lat);
  const lon0 = Math.floor(lon);
  for (let dLat = -2; dLat <= 2; dLat += 1) {
    for (let dLon = -2; dLon <= 2; dLon += 1) {
      const bucket = stationGrid.get(`${lat0 + dLat}:${lon0 + dLon}`) || [];
      for (const site of bucket) {
        const dist = Math.hypot(site.lat - lat, site.lon - lon);
        if (!best || dist < best.dist) best = { site, dist };
      }
    }
  }
  if (!best || best.dist > 1.2) return null;
  return best.site;
}

const bodies = [];

for (const feature of rivers.features) {
  const name = feature.properties.name_en || feature.properties.name || "Unnamed river";
  linesOf(feature).forEach((coords, index) => {
    if (coords.length < 2) return;
    const simple = simplify(coords, feature.properties.scalerank <= 3 ? 48 : 28);
    const fractal = fromXY(fractalLine(toXY(simple), 2, 0.16));
    const center = centroid(fractal);
    const site = nearestStation(center.lat, center.lon);
    bodies.push({
      id: `river-${bodies.length}`,
      name: index ? `${name} ${index + 1}` : name,
      kind: "river",
      rank: feature.properties.scalerank ?? 9,
      path: fractal,
      lat: center.lat,
      lon: center.lon,
      score: site?.score ?? null,
      site: site?.name ?? null,
      country: site?.country ?? null,
      observedAt: site?.date ?? null,
      do: site?.do ?? null,
      no3: site?.no3 ?? null,
      bod: site?.bod ?? null,
      ph: site?.ph ?? null,
    });
  });
}

for (const feature of lakes.features) {
  const name = feature.properties.name_en || feature.properties.name || "Unnamed lake";
  ringsOf(feature).forEach((coords, index) => {
    if (coords.length < 4) return;
    const simple = simplify(coords, 32);
    const fractal = fromXY(fractalRing(toXY(simple), 2, 0.12));
    const center = centroid(fractal);
    const site = nearestStation(center.lat, center.lon);
    bodies.push({
      id: `lake-${bodies.length}`,
      name: index ? `${name} ${index + 1}` : name,
      kind: "lake",
      rank: feature.properties.scalerank ?? 9,
      path: fractal,
      lat: center.lat,
      lon: center.lon,
      score: site?.score ?? null,
      site: site?.name ?? null,
      country: site?.country ?? null,
      observedAt: site?.date ?? null,
      do: site?.do ?? null,
      no3: site?.no3 ?? null,
      bod: site?.bod ?? null,
      ph: site?.ph ?? null,
    });
  });
}

const measured = bodies.filter((body) => body.score != null);
const payload = {
  generatedAt: new Date().toISOString(),
  source: "Natural Earth 10m rivers and lakes, fractalized; chemistry from nearest GRQA station within about 130 km",
  counts: {
    bodies: bodies.length,
    rivers: bodies.filter((body) => body.kind === "river").length,
    lakes: bodies.filter((body) => body.kind === "lake").length,
    measured: measured.length,
  },
  bodies,
};

await Bun.write("public/derived/world-water.json", JSON.stringify(payload));
console.log(payload.counts, "bytes", Bun.file("public/derived/world-water.json").size);
