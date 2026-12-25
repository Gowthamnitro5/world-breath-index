const FROM_DEG = {
  N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
  S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5,
};

export function project(lat, lon) {
  return { x: lon * 0.42, z: -lat * 0.42 };
}

export function localPoint(city, lat, lon) {
  return {
    x: (lon - city.lon) * 7.5,
    z: -(lat - city.lat) * 7.5,
  };
}

export function windVector(windFrom, windKmh) {
  const from = FROM_DEG[windFrom] ?? 0;
  const toward = ((from + 180) % 360) * (Math.PI / 180);
  const speed = Math.max(windKmh, 0.4) * 0.085;
  return {
    x: Math.sin(toward) * speed,
    z: -Math.cos(toward) * speed,
  };
}

export function latLonToVec3(lat, lon, radius) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return {
    x: -radius * Math.sin(phi) * Math.cos(theta),
    y: radius * Math.cos(phi),
    z: radius * Math.sin(phi) * Math.sin(theta),
  };
}

export function hazeColor(pm25) {
  if (pm25 >= 80) return 0xd4653a;
  if (pm25 >= 35) return 0xe0a15a;
  if (pm25 >= 15) return 0xc4b48a;
  return 0x8fb4c9;
}
