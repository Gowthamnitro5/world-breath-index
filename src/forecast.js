import { breathIndex } from "./score.js";

function asList(payload) {
  return Array.isArray(payload) ? payload : [payload];
}

export async function loadAirForecast(cities) {
  const lats = cities.map((city) => city.lat).join(",");
  const lons = cities.map((city) => city.lon).join(",");
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&hourly=pm2_5,us_aqi&current=pm2_5&forecast_days=2&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Air forecast did not load.");
  const rows = asList(await res.json());
  return cities.map((city, index) => {
    const hourly = rows[index]?.hourly;
    if (!hourly?.time?.length) return { ...city, forecast: null };
    // Hourly data starts at local midnight; begin at the current hour instead.
    const nowHour = rows[index]?.current?.time?.slice(0, 13);
    const start = Math.max(0, hourly.time.findIndex((time) => time.slice(0, 13) >= (nowHour ?? "")));
    const hours = hourly.time.slice(start, start + 25).map((time, i) => ({
      time,
      pm25: hourly.pm2_5[start + i],
      aqi: hourly.us_aqi[start + i],
    })).filter((hour) => hour.pm25 != null);
    const later = hours.at(-1) ?? hours[0];
    const peak = hours.reduce((best, hour) => (hour.pm25 > best.pm25 ? hour : best), hours[0]);
    const now = hours[0];
    const change = later && now ? later.pm25 - now.pm25 : null;
    return {
      ...city,
      forecast: {
        hours,
        nowPm25: now?.pm25 ?? null,
        laterPm25: later?.pm25 ?? null,
        laterAqi: later?.aqi ?? null,
        peakPm25: peak?.pm25 ?? null,
        peakAt: peak?.time ?? null,
        change,
        laterBreath: later ? breathIndex(later.pm25, city.windKmh) : null,
      },
    };
  });
}

export function forecastText(city) {
  const forecast = city.forecast;
  if (!forecast || forecast.change == null) return "24-hour forecast unavailable";
  const direction = forecast.change > 4 ? "worse" : forecast.change < -4 ? "better" : "about the same";
  // Raw CAMS model forecast: compared only with itself, never the corrected value.
  return `CAMS model forecast: ${direction} than now in 24 hours (${forecast.laterPm25.toFixed(0)} µg/m³, uncorrected).`;
}
