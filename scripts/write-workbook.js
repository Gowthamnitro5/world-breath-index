import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";

const snapshot = JSON.parse(
  readFileSync(new URL("../data/world-breath-snapshot.json", import.meta.url), "utf8"),
);

const workbook = new ExcelJS.Workbook();
await workbook.xlsx.readFile(new URL("../data/10-Day Cool Projects Sprint.xlsx", import.meta.url));

function addSheet(name) {
  const existing = workbook.getWorksheet(name);
  if (existing) workbook.removeWorksheet(existing.id);
  return workbook.addWorksheet(name);
}

const docs = addSheet("World Breath Index");
docs.columns = [{ width: 28 }, { width: 88 }];
docs.addRows([
  ["World Breath Index", ""],
  ["What it is", "A world ranking of trapped air. Cities are scored from live Open-Meteo PM2.5 and wind, then opened in a Three.js + Rapier breath lab."],
  ["Why this score", "AQI says how dirty the air is. Breath Index also raises the score when wind is weak, so stagnant cities rank worse than windy cities with the same PM2.5."],
  ["Formula", "stagnation = clamp((12 - windKmh) / 12, 0, 1)"],
  ["", "breath = pm25 * (1 + 0.9 * stagnation)"],
  ["Bands", "Clear < 20 · Moderate 20–45 · Stressed 45–90 · Unhealthy 90–150 · Severe 150+"],
  ["Air data", "Open-Meteo Air Quality API, current pm2_5, pm10, us_aqi. CAMS model, not CPCB/ground stations."],
  ["Wind data", "Open-Meteo Forecast API, current wind_speed_10m and wind_direction_10m."],
  ["Cities", "40 major cities. See the Cities and Live ranking sheets."],
  ["App", "http://127.0.0.1:5173/  ·  bun install && bun run dev"],
  ["City lab", "Click a city to open the 3D breath lab. Toggle fires, industry, and traffic. Back to world returns to the globe."],
  ["Limits", "Playable ranking only. Not an official AQI, not chemical source apportionment, not a health advisory."],
  ["Snapshot", snapshot.observedAt],
  ["Source sprint sheet", "https://docs.google.com/spreadsheets/d/1XdLE_WKYwSLT1fIEn3Mv-aBufdfGmYeQ26eMWdjyr6g"],
]);
docs.getRow(1).font = { bold: true, size: 16 };

const ranking = addSheet("Live ranking");
ranking.columns = [
  { header: "Rank", key: "rank", width: 8 },
  { header: "City", key: "name", width: 18 },
  { header: "Country", key: "country", width: 16 },
  { header: "Breath Index", key: "breath", width: 14 },
  { header: "PM2.5", key: "pm25", width: 10 },
  { header: "PM10", key: "pm10", width: 10 },
  { header: "US AQI", key: "aqi", width: 10 },
  { header: "Wind km/h", key: "windKmh", width: 12 },
  { header: "Wind from", key: "windFrom", width: 12 },
  { header: "Observed", key: "observedAt", width: 20 },
];
snapshot.rows.forEach((row, i) => {
  ranking.addRow({
    rank: i + 1,
    name: row.name,
    country: row.country,
    breath: Number(row.breath.toFixed(1)),
    pm25: row.pm25,
    pm10: row.pm10,
    aqi: row.aqi,
    windKmh: row.windKmh,
    windFrom: row.windFrom,
    observedAt: row.observedAt,
  });
});
ranking.getRow(1).font = { bold: true };

const cities = addSheet("Cities");
cities.columns = [
  { header: "ID", key: "id", width: 16 },
  { header: "City", key: "name", width: 18 },
  { header: "Country", key: "country", width: 16 },
  { header: "Lat", key: "lat", width: 12 },
  { header: "Lon", key: "lon", width: 12 },
];
snapshot.rows
  .slice()
  .sort((a, b) => a.name.localeCompare(b.name))
  .forEach((row) => cities.addRow(row));
cities.getRow(1).font = { bold: true };

await workbook.xlsx.writeFile(new URL("../data/Winter Vacation.xlsx", import.meta.url));
console.log("wrote data/Winter Vacation.xlsx");
