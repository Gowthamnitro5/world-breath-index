const sources = [
  ["satcat.csv", "https://celestrak.org/pub/satcat.csv"],
  ["gp-active.json", "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json"],
  ["gp-cosmos-debris.json", "https://celestrak.org/NORAD/elements/gp.php?GROUP=cosmos-2251-debris&FORMAT=json"],
  ["gp-iridium-debris.json", "https://celestrak.org/NORAD/elements/gp.php?GROUP=iridium-33-debris&FORMAT=json"],
  ["gp-fengyun-debris.json", "https://celestrak.org/NORAD/elements/gp.php?GROUP=fengyun-1c-debris&FORMAT=json"],
  ["gp-stations.json", "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json"],
];

for (const [name, url] of sources) {
  const res = await fetch(url, { headers: { "User-Agent": "WorldBreathIndex/0.1 (research)" } });
  if (!res.ok) {
    console.error(`FAIL ${name} ${res.status}`);
    continue;
  }
  const text = await res.text();
  await Bun.write(`data/space/${name}`, text);
  console.log(`OK ${name} ${text.length} bytes`);
}
