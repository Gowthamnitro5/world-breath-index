const FROM_DEG = {
  N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
  S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5,
};

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function bearing(from, to) {
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLon = toRad(to.lon - from.lon);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

function angleDelta(a, b) {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180);
}

function kmBetween(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function withRanks(cities) {
  const byAqi = [...cities].sort((a, b) => (b.aqi ?? 0) - (a.aqi ?? 0));
  const aqiRank = new Map(byAqi.map((city, i) => [city.id, i + 1]));
  return cities.map((city, i) => ({
    ...city,
    breathRank: i + 1,
    aqiRank: aqiRank.get(city.id) ?? i + 1,
  }));
}

export function downwindPath(city, cities) {
  const toward = ((FROM_DEG[city.windFrom] ?? 0) + 180) % 360;
  return cities
    .filter((other) => other.id !== city.id)
    .map((other) => ({
      city: other,
      delta: angleDelta(bearing(city, other), toward),
      km: kmBetween(city, other),
    }))
    .filter((row) => row.delta <= 35 && row.km <= 900)
    .sort((a, b) => a.km - b.km)
    .slice(0, 4);
}

export function downwindOf(city, cities) {
  return downwindPath(city, cities)[0]?.city ?? null;
}

export function downwindText(city, cities) {
  const path = downwindPath(city, cities);
  if (!path.length) return `${city.name} dirty air has no ranked city in its downwind path.`;
  const names = path.map((row) => `${row.city.name} (${Math.round(row.km)} km, PM2.5 ${row.city.pm25.toFixed(0)})`);
  return `Wind from ${city.windFrom} carries ${city.name} air toward ${names.join(", then ")}.`;
}

export function rankStory(city) {
  const gap = city.aqiRank - city.breathRank;
  if (gap >= 3) {
    return `${city.name} ranks worse for trapped air than for AQI. Weak wind is holding the pollution in place.`;
  }
  if (gap <= -3) {
    return `${city.name} looks worse on AQI than on trapped air. The wind is moving some of it away.`;
  }
  return `${city.name} ranks about the same for trapped air and AQI.`;
}
