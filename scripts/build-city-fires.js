const cities = JSON.parse(await Bun.file("data/cities.json").text());
const url = "https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv";
const res = await fetch(url);
if (!res.ok) throw new Error(`FIRMS ${res.status}`);
const lines = (await res.text()).trim().split(/\n/);
const header = lines[0].split(",");
const idx = Object.fromEntries(header.map((name, i) => [name, i]));

function km(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

const fires = lines.slice(1).map((line) => {
  const cols = line.split(",");
  return {
    lat: Number(cols[idx.latitude]),
    lon: Number(cols[idx.longitude]),
    frp: Number(cols[idx.frp]) || 0,
    confidence: Number(cols[idx.confidence]) || 0,
    date: cols[idx.acq_date],
    time: cols[idx.acq_time],
  };
}).filter((fire) => Number.isFinite(fire.lat) && fire.confidence >= 30);

const byCity = {};
for (const city of cities) {
  byCity[city.id] = fires
    .map((fire) => ({ ...fire, km: Number(km(city, fire).toFixed(1)) }))
    .filter((fire) => fire.km <= 80)
    .sort((a, b) => a.km - b.km)
    .slice(0, 40);
}

const payload = {
  generatedAt: new Date().toISOString(),
  source: "NASA FIRMS MODIS C6.1 active fires, last 24 hours",
  cities: byCity,
};
await Bun.write("public/derived/city-fires.json", JSON.stringify(payload));
console.log({
  fires: fires.length,
  citiesWithFire: Object.values(byCity).filter((rows) => rows.length).length,
  delhi: byCity.delhi.length,
});
