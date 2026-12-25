const DIRS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

export function compassFromDeg(deg) {
  return DIRS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

export function stagnation(windKmh) {
  return Math.min(1, Math.max(0, (12 - windKmh) / 12));
}

export function breathIndex(pm25, windKmh) {
  return pm25 * (1 + 0.9 * stagnation(windKmh));
}

export function band(index) {
  if (index >= 150) return "Severe";
  if (index >= 90) return "Unhealthy";
  if (index >= 45) return "Stressed";
  if (index >= 20) return "Moderate";
  return "Clear";
}
