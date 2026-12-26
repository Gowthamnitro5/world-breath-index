const years = [];
for (let y = 1957; y <= 2026; y += 1) years.push(y);

const all = [];
const seen = new Set();
for (const year of years) {
  const url = `https://celestrak.org/NORAD/elements/gp.php?INTDES=${year}&FORMAT=json`;
  const res = await fetch(url, { headers: { "User-Agent": "WorldBreathIndex/0.1 (research)" } });
  const text = await res.text();
  if (!res.ok || !text.startsWith("[")) {
    console.log("skip", year, res.status, text.slice(0, 60));
    continue;
  }
  const rows = JSON.parse(text);
  let added = 0;
  for (const row of rows) {
    const id = String(row.NORAD_CAT_ID);
    if (seen.has(id)) continue;
    seen.add(id);
    all.push(row);
    added += 1;
  }
  console.log(year, rows.length, "added", added, "total", all.length);
}

await Bun.write("data/space/gp-onorbit.json", JSON.stringify(all));
console.log("wrote", all.length);
