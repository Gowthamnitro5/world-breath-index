const cities = JSON.parse(await Bun.file("data/cities.json").text());
const rivers = JSON.parse(await Bun.file("data/water/ne_10m_rivers_lake_centerlines.geojson").text());
const lakes = JSON.parse(await Bun.file("data/water/ne_10m_lakes.geojson").text());
const coasts = JSON.parse(await Bun.file("data/water/ne_10m_coastline.geojson").text());

function walk(coords, visit) {
  if (typeof coords[0] === "number") visit(coords);
  else coords.forEach((child) => walk(child, visit));
}

function nearestDeg(feature, city) {
  let best = Infinity;
  walk(feature.geometry.coordinates, ([lon, lat]) => {
    best = Math.min(best, Math.hypot(lat - city.lat, lon - city.lon));
  });
  return best;
}

function clipLine(coords, city, deg) {
  return coords.filter(([lon, lat]) => Math.abs(lat - city.lat) <= deg && Math.abs(lon - city.lon) <= deg);
}

function featureLines(feature) {
  if (feature.geometry.type === "LineString") return [feature.geometry.coordinates];
  if (feature.geometry.type === "MultiLineString") return feature.geometry.coordinates;
  return [];
}

function featurePolys(feature) {
  if (feature.geometry.type === "Polygon") return [feature.geometry.coordinates[0]];
  if (feature.geometry.type === "MultiPolygon") return feature.geometry.coordinates.map((poly) => poly[0]);
  return [];
}

function collect(features, city, maxDeg, kind, nameFallback) {
  return features
    .map((feature) => ({ feature, dist: nearestDeg(feature, city) }))
    .filter((item) => item.dist <= maxDeg)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 6)
    .flatMap(({ feature }) => {
      const name = feature.properties.name || feature.properties.name_en || nameFallback;
      if (kind === "lake") {
        return featurePolys(feature)
          .map((ring) => clipLine(ring, city, 0.45))
          .filter((coords) => coords.length >= 4)
          .map((coords) => ({ kind, name, coords }));
      }
      return featureLines(feature)
        .map((line) => clipLine(line, city, 0.45))
        .filter((coords) => coords.length >= 2)
        .map((coords) => ({ kind, name, coords }));
    });
}

const out = {};
for (const city of cities) {
  const bodies = [
    ...collect(rivers.features, city, 1.45, "river", "River"),
    ...collect(lakes.features, city, 1.45, "lake", "Lake"),
    ...collect(coasts.features, city, 0.7, "coast", "Coast"),
  ];
  if (!bodies.length) {
    const nearest = [...rivers.features, ...lakes.features, ...coasts.features]
      .map((feature) => ({ feature, dist: nearestDeg(feature, city) }))
      .sort((a, b) => a.dist - b.dist)[0];
    if (nearest && nearest.dist <= 1.6) {
      const kind = nearest.feature.properties.featurecla?.toLowerCase().includes("lake")
        ? "lake"
        : nearest.feature.geometry.type.includes("Line") && nearest.dist < 3
          ? (coasts.features.includes(nearest.feature) ? "coast" : "river")
          : "river";
      const line = featureLines(nearest.feature)[0] || featurePolys(nearest.feature)[0] || [];
      const closest = [...line].sort((a, b) => Math.hypot(a[1] - city.lat, a[0] - city.lon) - Math.hypot(b[1] - city.lat, b[0] - city.lon)).slice(0, 12);
      if (closest.length >= 2) {
        bodies.push({
          kind,
          name: nearest.feature.properties.name || nearest.feature.properties.name_en || "Nearest water",
          coords: closest,
        });
      }
    }
  }
  out[city.id] = { bodies };
  console.log(city.id, bodies.length, [...new Set(bodies.map((b) => `${b.kind}:${b.name}`))].slice(0, 5).join(", "));
}

await Bun.write("public/derived/water-bodies.json", JSON.stringify(out));
console.log("wrote", Object.keys(out).length, "cities");
