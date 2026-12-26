const satcatText = await Bun.file("data/space/satcat.csv").text();
const gp = JSON.parse(await Bun.file("data/space/gp-onorbit.json").text());
const active = JSON.parse(await Bun.file("data/space/gp-active.json").text());
const activeIds = new Set(active.map((row) => String(row.NORAD_CAT_ID)));

const lines = satcatText.trim().split(/\n/);
const header = lines[0].split(",");
const idx = Object.fromEntries(header.map((name, i) => [name, i]));
const satcat = new Map();

const census = {
  cataloged: 0,
  decayed: 0,
  onOrbitSatcat: 0,
  payloads: 0,
  rocketBodies: 0,
  debrisCataloged: 0,
  unknownCataloged: 0,
  commissioned: 0,
  decommissioned: 0,
};

for (const line of lines.slice(1)) {
  const cols = line.split(",");
  const row = {
    name: cols[idx.OBJECT_NAME],
    norad: cols[idx.NORAD_CAT_ID],
    type: cols[idx.OBJECT_TYPE],
    ops: cols[idx.OPS_STATUS_CODE],
    owner: cols[idx.OWNER],
    launch: cols[idx.LAUNCH_DATE],
    decay: cols[idx.DECAY_DATE],
    rcs: Number(cols[idx.RCS]) || null,
  };
  satcat.set(row.norad, row);
  census.cataloged += 1;
  if (row.decay) census.decayed += 1;
  else census.onOrbitSatcat += 1;
  if (row.type === "PAY") census.payloads += 1;
  else if (row.type === "R/B") census.rocketBodies += 1;
  else if (row.type === "DEB") census.debrisCataloged += 1;
  else census.unknownCataloged += 1;
  if (row.type === "PAY" && ["+", "P", "B", "S", "X"].includes(row.ops)) census.commissioned += 1;
  if (row.type === "PAY" && (row.ops === "-" || row.ops === "D")) census.decommissioned += 1;
}

function classify(row, meta) {
  const name = row.OBJECT_NAME || meta?.name || "";
  if (meta?.type === "DEB" || /\bDEB\b|DEBRIS/i.test(name)) return "debris";
  if (meta?.type === "R/B" || /R\/B|ROCKET BODY/i.test(name)) return "rocket";
  if (meta?.type === "PAY") {
    if (["+", "P", "B", "S", "X"].includes(meta.ops) || activeIds.has(String(row.NORAD_CAT_ID))) return "active";
    return "inactive";
  }
  if (activeIds.has(String(row.NORAD_CAT_ID))) return "active";
  return "unknown";
}

const objects = [];
const live = { active: 0, inactive: 0, rocket: 0, debris: 0, unknown: 0 };

for (const row of gp) {
  const meta = satcat.get(String(row.NORAD_CAT_ID));
  const kind = classify(row, meta);
  live[kind] += 1;
  objects.push([
    Number(row.NORAD_CAT_ID),
    row.OBJECT_NAME,
    kind,
    meta?.owner || "",
    row.EPOCH,
    row.MEAN_MOTION,
    row.ECCENTRICITY,
    row.INCLINATION,
    row.RA_OF_ASC_NODE,
    row.ARG_OF_PERICENTER,
    row.MEAN_ANOMALY,
    row.BSTAR,
    row.MEAN_MOTION_DOT,
    row.MEAN_MOTION_DDOT,
    meta?.rcs ?? null,
  ]);
}

const payload = {
  generatedAt: new Date().toISOString(),
  source: "CelesTrak SATCAT and GP element sets",
  census: {
    ...census,
    trackedNow: objects.length,
    live,
  },
  objects,
};

await Bun.write("public/derived/space.json", JSON.stringify(payload));
await Bun.write("data/space/census.json", JSON.stringify(payload.census, null, 2));
console.log(JSON.stringify(payload.census, null, 2));
console.log("bytes", Bun.file("public/derived/space.json").size);
