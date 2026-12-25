// Download one year of IMD 0.25° gridded daily rainfall (NetCDF).
// Bun's fetch completes imdpune.gov.in's incomplete TLS chain; Python's
// urllib does not, so the pipeline shells out to this script.
//   bun scripts/fetch-imd.js 2024 data/cache/imd/RF25_2024.nc
const [year, out] = process.argv.slice(2);
if (!/^\d{4}$/.test(year ?? "") || !out) {
  console.error("usage: bun scripts/fetch-imd.js <year> <out.nc>");
  process.exit(2);
}
const res = await fetch("https://imdpune.gov.in/cmpg/Griddata/RF25.php", {
  method: "POST",
  body: new URLSearchParams({ RF25: year }),
  headers: { Referer: "https://imdpune.gov.in/cmpg/Griddata/Rainfall_25_NetCDF.html" },
});
const body = new Uint8Array(await res.arrayBuffer());
const magic = new TextDecoder().decode(body.slice(0, 3));
if (!res.ok || magic !== "CDF") {
  console.error(`IMD ${year}: HTTP ${res.status}, ${body.length} bytes, not NetCDF`);
  process.exit(1);
}
await Bun.write(`${out}.part`, body);
const { renameSync } = await import("node:fs");
renameSync(`${out}.part`, out);
console.log(`IMD ${year}: ${(body.length / 1e6).toFixed(1)} MB`);
