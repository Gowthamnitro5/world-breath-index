import { breathIndex } from "./score.js";

function asList(payload) {
  return Array.isArray(payload) ? payload : [payload];
}

export async function loadAirForecast(cities) {
  const lats = cities.map((city) => city.lat).join(",");
  const lons = cities.map((city) => city.lon).join(",");
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&hourly=pm2_5,us_aqi&forecast_days=2&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Air forecast did not load.");
  const rows = asList(await res.json());
  return cities.map((city, index) => {
    const hourly = rows[index]?.hourly;
    if (!hourly?.time?.length) return { ...city, forecast: null };
    const hours = hourly.time.slice(0, 24).map((time, i) => ({
      time,
      pm25: hourly.pm2_5[i],
      aqi: hourly.us_aqi[i],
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
  return `In 24 hours PM2.5 is ${forecast.laterPm25.toFixed(0)} µg/m³, ${direction} than now. Peak ${forecast.peakPm25.toFixed(0)} µg/m³.`;
}
