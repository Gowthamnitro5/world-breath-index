const TODAY = new Date("2026-12-26T00:00:00Z");

const CONSTELLATIONS = [
  { id: "starlink", name: "Starlink", match: /STARLINK/i, operator: "SpaceX", designLife: 5, note: "SpaceX designs Starlink for about five years, then lowers each satellite to burn up." },
  { id: "oneweb", name: "OneWeb", match: /ONEWEB/i, operator: "Eutelsat OneWeb", designLife: 5, note: "First-generation OneWeb satellites launched 2019–2021. Eutelsat plans progressive replacement from 2027." },
  { id: "kuiper", name: "Amazon Leo", match: /KUIPER|AMAZON LEO/i, operator: "Amazon", designLife: null, note: "Amazon Leo, formerly Kuiper, is still being deployed." },
  { id: "qianfan", name: "Qianfan", match: /QIANFAN|SPACESAIL|G60/i, operator: "Spacesail", designLife: null, note: "Chinese broadband constellation, also called Spacesail or G60." },
  { id: "guowang", name: "Guowang", match: /GUOWANG|HULIANWANG|SATNET/i, operator: "China SatNet", designLife: null, note: "Chinese national broadband constellation." },
  { id: "oneweb-geo", name: "Eutelsat GEO", match: /EUTELSAT/i, operator: "Eutelsat", designLife: 15, note: "Geostationary communications fleet. End-of-life satellites are moved to a graveyard orbit." },
  { id: "iridium", name: "Iridium", match: /IRIDIUM/i, operator: "Iridium", designLife: 15, note: "Iridium NEXT design life is about 15 years. Original Iridium satellites were largely deorbited." },
  { id: "globalstar", name: "Globalstar", match: /GLOBALSTAR/i, operator: "Globalstar", designLife: 15, note: "Second-generation Globalstar satellites fly near 1,400 km and need propulsion to retire." },
  { id: "orbcomm", name: "ORBCOMM", match: /ORBCOMM/i, operator: "ORBCOMM", designLife: 10, note: "Machine-to-machine constellation. Several first-generation satellites remain in orbit after retirement." },
  { id: "gps", name: "GPS", match: /GPS|NAVSTAR/i, operator: "United States", designLife: 12, note: "Older GPS blocks are being retired as GPS III satellites enter the constellation." },
  { id: "glonass", name: "GLONASS", match: /GLONASS|URAGAN/i, operator: "Russia", designLife: 7, note: "GLONASS-M and GLONASS-K satellites replace older Uragan spacecraft as they fail." },
  { id: "galileo", name: "Galileo", match: /GALILEO/i, operator: "European Union", designLife: 12, note: "European navigation constellation in medium Earth orbit." },
  { id: "beidou", name: "BeiDou", match: /BEIDOU/i, operator: "China", designLife: 12, note: "Chinese navigation constellation with MEO, GEO, and inclined geosynchronous satellites." },
  { id: "planet", name: "Planet", match: /FLOCK|SKYSAT/i, operator: "Planet", designLife: 3, note: "Dove and SkySat Earth-observation satellites. Doves are designed for a short LEO life." },
  { id: "spire", name: "Spire", match: /LEMUR/i, operator: "Spire", designLife: 3, note: "Lemur CubeSats for weather and ship tracking." },
  { id: "yaogan", name: "Yaogan", match: /YAOGAN/i, operator: "China", designLife: null, note: "Chinese remote-sensing series, often flown in groups." },
  { id: "intelsat", name: "Intelsat", match: /INTELSAT|GALAXY /i, operator: "Intelsat", designLife: 15, note: "Geostationary communications fleet." },
  { id: "ses", name: "SES", match: /\bSES-|ASTRA /i, operator: "SES", designLife: 15, note: "Geostationary communications fleet." },
];

function constellationOf(name) {
  return CONSTELLATIONS.find((row) => row.match.test(name || "")) || null;
}

function parseUcsDate(value) {
  const text = String(value || "").replace(/"/g, "").trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(text);
  if (!match) return null;
  const year = Number(match[3]) < 100 ? 2000 + Number(match[3]) : Number(match[3]);
  return `${year}-${String(match[1]).padStart(2, "0")}-${String(match[2]).padStart(2, "0")}`;
}

function parseLife(value) {
  const text = String(value || "").replace(/"/g, "").replace(/,/g, "").trim();
  const match = /(\d+(?:\.\d+)?)/.exec(text);
  return match ? Number(match[1]) : null;
}

function addYears(iso, years) {
  if (!iso || years == null) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCFullYear(date.getUTCFullYear() + Math.floor(years));
  date.setUTCMonth(date.getUTCMonth() + Math.round((years % 1) * 12));
  return date.toISOString().slice(0, 10);
}

function yearsBetween(iso, now = TODAY) {
  if (!iso) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return (now - date) / (365.25 * 24 * 3600 * 1000);
}

const ucsText = await Bun.file("data/space/ucs-satellites.txt").text();
const ucsLines = ucsText.trim().split(/\n/);
const ucs = new Map();
for (const line of ucsLines.slice(1)) {
  const cols = line.split("\t").map((cell) => cell.replace(/^"|"$/g, "").trim());
  const norad = cols[26];
  if (!norad) continue;
  ucs.set(norad, {
    official: cols[1] || cols[0],
    operator: cols[4] || "",
    purpose: cols[6] || "",
    detail: cols[7] || "",
    orbit: cols[8] || "",
    mass: cols[16] || "",
    launch: parseUcsDate(cols[19]),
    lifetime: parseLife(cols[20]),
    vehicle: cols[24] || "",
  });
}

const satcatText = await Bun.file("data/space/satcat.csv").text();
const satLines = satcatText.trim().split(/\n/);
const satHeader = satLines[0].split(",");
const satIdx = Object.fromEntries(satHeader.map((name, i) => [name, i]));
const satcat = new Map();
const decayedByConstellation = Object.fromEntries(CONSTELLATIONS.map((row) => [row.id, 0]));
const decayedMembers = Object.fromEntries(CONSTELLATIONS.map((row) => [row.id, []]));

for (const line of satLines.slice(1)) {
  const cols = line.split(",");
  const norad = cols[satIdx.NORAD_CAT_ID];
  const name = cols[satIdx.OBJECT_NAME];
  const row = {
    name,
    type: cols[satIdx.OBJECT_TYPE],
    launch: cols[satIdx.LAUNCH_DATE] || null,
    decay: cols[satIdx.DECAY_DATE] || null,
    ops: cols[satIdx.OPS_STATUS_CODE] || "",
  };
  satcat.set(norad, row);
  const constellation = constellationOf(name);
  if (constellation && row.type === "PAY" && row.decay) {
    decayedByConstellation[constellation.id] += 1;
    decayedMembers[constellation.id].push({
      norad: Number(norad),
      name,
      launch: row.launch,
      decay: row.decay,
    });
  }
}

const space = JSON.parse(await Bun.file("public/derived/space.json").text());
const byNorad = {};
const live = Object.fromEntries(CONSTELLATIONS.map((row) => [row.id, {
  tracked: 0, active: 0, inactive: 0, pastLife: 0, dueSoon: 0,
}]));
const retirements = [];

for (const row of space.objects) {
  const [norad, name, kind] = row;
  if (kind !== "active" && kind !== "inactive") continue;
  const meta = satcat.get(String(norad)) || {};
  const extra = ucs.get(String(norad)) || {};
  const constellation = constellationOf(name);
  const launch = extra.launch || meta.launch || null;
  const lifetime = extra.lifetime ?? constellation?.designLife ?? null;
  const retireOn = addYears(launch, lifetime);
  const age = yearsBetween(launch);
  const pastLife = Boolean(retireOn && retireOn <= "2026-12-26");
  const dueSoon = Boolean(retireOn && retireOn > "2026-12-26" && retireOn <= "2028-12-26");
  const record = {
    constellation: constellation?.id || null,
    constellationName: constellation?.name || null,
    operator: extra.operator || constellation?.operator || "",
    purpose: extra.purpose || "",
    detail: extra.detail || "",
    orbit: extra.orbit || "",
    launch,
    ageYears: age == null ? null : Number(age.toFixed(1)),
    designLife: lifetime,
    lifetimeSource: extra.lifetime != null ? "UCS 2023" : constellation?.designLife != null ? "published constellation design life" : null,
    retireOn,
    pastLife,
    dueSoon,
    kind,
  };
  byNorad[norad] = record;

  if (constellation) {
    const bucket = live[constellation.id];
    bucket.tracked += 1;
    bucket[kind] += 1;
    if (kind === "active" && pastLife) bucket.pastLife += 1;
    if (kind === "active" && dueSoon) bucket.dueSoon += 1;
  }

  if (kind === "inactive" || pastLife || dueSoon) {
    retirements.push({
      norad,
      name,
      constellation: constellation?.name || "Independent satellite",
      launch,
      ageYears: record.ageYears,
      designLife: lifetime,
      retireOn,
      status: kind === "inactive"
        ? "Already retired, still in orbit"
        : pastLife
          ? "Past design life"
          : `Estimated retirement ${retireOn}`,
    });
  }
}

retirements.sort((a, b) => {
  const rank = (row) => row.status.startsWith("Already") ? 2 : row.status.startsWith("Past") ? 0 : 1;
  return rank(a) - rank(b) || String(a.retireOn || "9999").localeCompare(String(b.retireOn || "9999"));
});

const constellations = CONSTELLATIONS.map((row) => ({
  id: row.id,
  name: row.name,
  operator: row.operator,
  designLife: row.designLife,
  note: row.note,
  decayed: decayedByConstellation[row.id],
  decayedMembers: decayedMembers[row.id].sort((a, b) => String(b.decay).localeCompare(String(a.decay))),
  ...live[row.id],
})).filter((row) => row.tracked || row.decayed)
  .sort((a, b) => b.tracked - a.tracked);

const payload = {
  generatedAt: new Date().toISOString(),
  asOf: "2026-12-26",
  sources: [
    "CelesTrak SATCAT launch and decay dates",
    "UCS Satellite Database, 1 May 2023, expected lifetime",
    "Published constellation design lives where UCS has no row",
  ],
  note: "A design-life date is an estimate from launch plus published lifetime. It is not an operator retirement order.",
  constellations,
  retirements: retirements.slice(0, 80),
  retirementCounts: {
    pastLife: retirements.filter((row) => row.status === "Past design life").length,
    dueSoon: retirements.filter((row) => row.status.startsWith("Estimated")).length,
    retiredStillUp: retirements.filter((row) => row.status.startsWith("Already")).length,
  },
  byNorad,
};

await Bun.write("public/derived/constellations.json", JSON.stringify(payload));
console.log(JSON.stringify({
  constellations: constellations.map((row) => [row.name, row.tracked, row.pastLife, row.dueSoon, row.decayed]),
  retirementCounts: payload.retirementCounts,
  bytes: Bun.file("public/derived/constellations.json").size,
}, null, 2));
