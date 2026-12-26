const sources = [
  ["gp-catalog.json", "https://celestrak.org/NORAD/elements/gp.php?GROUP=catalog&FORMAT=json"],
  ["gp-analyst.json", "https://celestrak.org/NORAD/elements/gp.php?GROUP=analyst&FORMAT=json"],
];

for (const [name, url] of sources) {
  const res = await fetch(url, { headers: { "User-Agent": "WorldBreathIndex/0.1 (research)" } });
  const text = await res.text();
  console.log(name, res.status, text.slice(0, 80).replace(/\n/g, " "), text.length);
  if (res.ok && text.startsWith("[")) await Bun.write(`data/space/${name}`, text);
}
