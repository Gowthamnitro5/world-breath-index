import { cellToBoundary, cellToLatLng, gridDisk, latLngToCell } from "h3-js";

const RES = 8;
const RINGS = 6;
const BATCH = 40;

function asList(payload) {
  return Array.isArray(payload) ? payload : [payload];
}

export function cityCells(city) {
  const origin = latLngToCell(city.lat, city.lon, RES);
  return gridDisk(origin, RINGS).map((id) => {
    const [lat, lon] = cellToLatLng(id);
    return {
      id,
      lat,
      lon,
      boundary: cellToBoundary(id),
    };
  });
}

async function fetchBatch(cells) {
  const lats = cells.map((cell) => cell.lat).join(",");
  const lons = cells.map((cell) => cell.lon).join(",");
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=pm2_5,us_aqi&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo zone request failed (${res.status}).`);
  return asList(await res.json());
}

export async function loadCityZones(city) {
  const cells = cityCells(city);
  const rows = [];
  try {
    for (let i = 0; i < cells.length; i += BATCH) {
      rows.push(...await fetchBatch(cells.slice(i, i + BATCH)));
    }
  } catch {
    return cells.map((cell) => ({
      ...cell,
      pm25: city.pm25,
      aqi: city.aqi,
      fallback: true,
    }));
  }
  return cells.map((cell, i) => ({
    ...cell,
    pm25: rows[i]?.current?.pm2_5 ?? city.pm25,
    aqi: rows[i]?.current?.us_aqi ?? city.aqi,
  }));
}
