const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

export async function loadCityFires() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}derived/city-fires.json`, { cache: "no-store" });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.includes("json")) return { cities: {} };
    return res.json();
  } catch {
    return { cities: {} };
  }
}

function bbox(city) {
  const dLat = 0.02;
  const dLon = 0.02 / Math.max(0.35, Math.cos((city.lat * Math.PI) / 180));
  return {
    south: city.lat - dLat,
    north: city.lat + dLat,
    west: city.lon - dLon,
    east: city.lon + dLon,
  };
}

async function overpass(query) {
  let lastError = null;
  for (const endpoint of ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function ringOf(way, nodes) {
  return (way.nodes || []).map((id) => nodes.get(id)).filter(Boolean);
}

export async function loadCitySources(city, fires = []) {
  const box = bbox(city);
  const query = `[out:json][timeout:25];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](${box.south},${box.west},${box.north},${box.east});
  way["landuse"="industrial"](${box.south},${box.west},${box.north},${box.east});
  way["building"~"industrial|warehouse"](${box.south},${box.west},${box.north},${box.east});
  way["man_made"="works"](${box.south},${box.west},${box.north},${box.east});
);
out body;>;out skel qt;`;
  const roads = [];
  const industry = [];
  try {
    const payload = await overpass(query);
    const nodes = new Map();
    for (const el of payload.elements || []) {
      if (el.type === "node") nodes.set(el.id, [el.lon, el.lat]);
    }
    for (const el of payload.elements || []) {
      if (el.type !== "way") continue;
      const path = ringOf(el, nodes);
      if (path.length < 2) continue;
      if (el.tags?.highway) {
        roads.push({
          kind: "traffic",
          name: el.tags.name || el.tags.highway,
          path,
        });
      } else if (el.tags?.landuse === "industrial" || el.tags?.building === "industrial" || el.tags?.building === "warehouse" || el.tags?.man_made === "works") {
        const mid = path[Math.floor(path.length / 2)];
        industry.push({
          kind: "industry",
          name: el.tags?.name || "Industrial site",
          path,
          lat: mid[1],
          lon: mid[0],
        });
      }
    }
  } catch {
    // The city can still open if Overpass is busy.
  }

  return {
    roads: roads.slice(0, 80),
    industry: industry.slice(0, 40),
    fires: fires.slice(0, 40),
  };
}

export function sourcePointsFromMap(city, sources, mapped) {
  const points = [];
  if (sources.traffic) {
    for (const road of mapped.roads.slice(0, 8)) {
      const mid = road.path[Math.floor(road.path.length / 2)];
      points.push({ kind: "traffic", lon: mid[0], lat: mid[1] });
    }
  }
  if (sources.industry) {
    for (const site of mapped.industry.slice(0, 6)) {
      points.push({ kind: "industry", lon: site.lon, lat: site.lat });
    }
  }
  if (sources.fire) {
    for (const fire of mapped.fires.filter((item) => item.km <= 25).slice(0, 6)) {
      points.push({ kind: "fire", lon: fire.lon, lat: fire.lat });
    }
  }
  return points;
}
