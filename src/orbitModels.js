import * as THREE from "three";

const ROCKET_WASTE = [
  { match: /FALCON 9/i, vehicle: "Falcon 9", stage: "Second stage", form: "rocketLong", waste: "Empty RP-1 and liquid-oxygen tanks, Merlin Vacuum engine, payload adapter", mass: "about 4,000 kg dry, typical" },
  { match: /FALCON HEAVY/i, vehicle: "Falcon Heavy", stage: "Second stage", form: "rocketLong", waste: "Empty RP-1 and liquid-oxygen tanks, Merlin Vacuum engine, payload adapter", mass: "about 4,000 kg dry, typical" },
  { match: /ATLAS.*CENTAUR|CENTAUR/i, vehicle: "Atlas Centaur", stage: "Centaur upper stage", form: "rocketLong", waste: "Stainless balloon tanks, RL10 engine, leftover cryogenic plumbing", mass: "about 2,200 kg dry, typical" },
  { match: /DELTA 4/i, vehicle: "Delta IV", stage: "DCSS upper stage", form: "rocketLong", waste: "Cryogenic tanks, RL10 engine, payload attach fitting", mass: "about 3,500 kg dry, typical" },
  { match: /DELTA/i, vehicle: "Delta", stage: "Delta upper stage", form: "rocketLong", waste: "Spent hypergolic or cryogenic tanks and engine bell", mass: "about 1,000 kg dry, typical" },
  { match: /ARIANE 5/i, vehicle: "Ariane 5", stage: "EPS or ESC-A upper stage", form: "rocketLong", waste: "Empty storable or cryogenic tanks, engine, vehicle equipment bay", mass: "about 1,300 to 4,500 kg dry, typical" },
  { match: /ARIANE/i, vehicle: "Ariane", stage: "Ariane upper stage", form: "rocketLong", waste: "Spent upper-stage tanks, engine, and adapter", mass: "about 1,200 kg dry, typical" },
  { match: /BREEZE-M/i, vehicle: "Proton or Angara", stage: "Briz-M upper stage", form: "rocketCompact", waste: "Core tank plus discarded auxiliary propellant tank ring", mass: "about 2,400 kg dry, typical" },
  { match: /FREGAT/i, vehicle: "Soyuz or Zenit", stage: "Fregat upper stage", form: "rocketCompact", waste: "Spherical tank cluster, main engine, leftover attitude thrusters", mass: "about 1,000 kg dry, typical" },
  { match: /BLOCK DM/i, vehicle: "Proton or Zenit", stage: "Blok DM upper stage", form: "rocketCompact", waste: "Toroidal tank, 11D58 engine, leftover kerosene and oxygen", mass: "about 2,500 kg dry, typical" },
  { match: /ELECTRON/i, vehicle: "Electron", stage: "Kick Stage", form: "rocketCompact", waste: "Small Curie-engine stage, empty tanks, payload adapter", mass: "about 50 kg dry, typical" },
  { match: /\bIUS\b/i, vehicle: "IUS", stage: "Inertial Upper Stage", form: "rocketCompact", waste: "Solid-motor casings and leftover avionics ring", mass: "about 1,200 kg dry, typical" },
  { match: /TITAN/i, vehicle: "Titan", stage: "Transtage or upper stage", form: "rocketLong", waste: "Spent hypergolic tanks and engine cluster", mass: "about 1,800 kg dry, typical" },
  { match: /PSLV|GSLV/i, vehicle: "PSLV or GSLV", stage: "Indian upper stage", form: "rocketLong", waste: "Spent liquid stage tanks, engine, and payload adapter", mass: "about 1,000 kg dry, typical" },
  { match: /CZ-5|LONG MARCH 5/i, vehicle: "Long March 5", stage: "Upper stage", form: "rocketLong", waste: "Cryogenic tanks, YF-75D engines, payload adapter", mass: "about 6,000 kg dry, typical" },
  { match: /CZ-3|LONG MARCH 3/i, vehicle: "Long March 3", stage: "Third stage", form: "rocketLong", waste: "Cryogenic tanks, YF-75 engines, leftover insulation", mass: "about 2,800 kg dry, typical" },
  { match: /CZ-6|LONG MARCH 6/i, vehicle: "Long March 6", stage: "Upper stage", form: "rocketLong", waste: "Spent stage tanks and engine; some CZ-6A stages later broke up", mass: "about 1,000 kg dry, typical" },
  { match: /CZ-|LONG MARCH/i, vehicle: "Long March", stage: "Long March upper stage", form: "rocketLong", waste: "Spent stage tanks, engine, and interstage ring", mass: "about 1,500 kg dry, typical" },
  { match: /SL-12|SL-13|PROTON/i, vehicle: "Proton", stage: "Proton upper stage", form: "rocketLong", waste: "Spent hypergolic tanks and engine; often left with Briz or Blok D hardware", mass: "about 3,000 kg dry, typical" },
  { match: /SL-16|ZENIT/i, vehicle: "Zenit", stage: "Zenit second stage", form: "rocketLong", waste: "Large empty tanks and RD-120 engine; several later fragmented", mass: "about 8,900 kg dry, typical" },
  { match: /SL-4|SL-6|SOYUZ|MOLNIYA/i, vehicle: "Soyuz or Molniya", stage: "Block I or Molniya upper stage", form: "rocket", waste: "Empty kerosene and oxygen tanks, RD-0110 engine, payload adapter", mass: "about 2,400 kg dry, typical" },
  { match: /SL-3|SL-8|SL-14|VOSTOK|KOSMOS/i, vehicle: "Vostok, Kosmos, or Tsiklon", stage: "Soviet upper stage", form: "rocket", waste: "Spent stage cylinder, engine bell, and leftover ullage hardware", mass: "about 1,400 kg dry, typical" },
  { match: /H-2|H2A|H-II/i, vehicle: "H-II", stage: "Japanese upper stage", form: "rocketLong", waste: "Cryogenic tanks, LE-5 engine, payload adapter", mass: "about 3,000 kg dry, typical" },
  { match: /THOR|ABLE|AGENA|SCOUT|VANGUARD/i, vehicle: "Early US launcher", stage: "Historic upper stage", form: "rocket", waste: "Spent solid or liquid stage casing from an early launch", mass: "hundreds of kilograms, typical" },
];

const DEBRIS_EVENTS = [
  { match: /FENGYUN 1C/i, source: "Fengyun-1C", event: "2007 anti-satellite test", waste: "Shattered weather-satellite fragments" },
  { match: /COSMOS 2251/i, source: "Cosmos 2251", event: "2009 collision with Iridium 33", waste: "Dead satellite breakup fragments" },
  { match: /IRIDIUM 33/i, source: "Iridium 33", event: "2009 collision with Cosmos 2251", waste: "Active-satellite breakup fragments" },
  { match: /CZ-6A/i, source: "Long March 6A", event: "Upper-stage breakup", waste: "Rocket-body fragmentation debris" },
  { match: /NOAA 16/i, source: "NOAA 16", event: "2015 battery breakup", waste: "Weather-satellite fragments" },
  { match: /COSMOS 1275/i, source: "Cosmos 1275", event: "1981 satellite breakup", waste: "Cataloged satellite fragments" },
  { match: /DELTA/i, source: "Delta stage", event: "Historic Delta stage breakup", waste: "Rocket-body fragments" },
  { match: /THOR/i, source: "Thor stage", event: "Historic Thor stage breakup", waste: "Rocket-body fragments" },
  { match: /BREEZE-M/i, source: "Briz-M", event: "Briz-M tank or stage breakup", waste: "Upper-stage fragments" },
  { match: /SL-16/i, source: "Zenit second stage", event: "SL-16 stage breakup", waste: "Rocket-body fragments" },
];

export function rocketWaste(object) {
  const name = object.name || "";
  return ROCKET_WASTE.find((row) => row.match.test(name)) || {
    vehicle: name.replace(/\s+R\/B.*$/i, "").trim() || "Unknown launcher",
    stage: "Spent rocket body",
    form: "rocket",
    waste: "Empty tanks, engine bell, and leftover stage hardware",
    mass: object.rcs ? `radar size ${object.rcs.toFixed(2)} m²` : "mass unknown",
  };
}

export function debrisWaste(object) {
  const name = object.name || "";
  const known = DEBRIS_EVENTS.find((row) => row.match.test(name));
  if (known) return known;
  const source = name.replace(/\s+DEB.*$/i, "").trim() || "Unknown parent";
  return { source, event: "Cataloged fragmentation or shed part", waste: "Irregular debris fragment" };
}

export function modelClass(object) {
  const name = object.name || "";
  if (object.kind === "rocket") return rocketWaste(object).form;
  if (object.kind === "debris") return "debris";
  if (/STARLINK/i.test(name)) return object.kind === "inactive" ? "deadStarlink" : "starlink";
  if (/ONEWEB/i.test(name)) return object.kind === "inactive" ? "dead" : "oneweb";
  if (/FLOCK|LEMUR|CUBESAT|DOVE/i.test(name)) return "cubesat";
  if (/GPS|NAVSTAR|GALILEO|BEIDOU|GLONASS/i.test(name)) return object.kind === "inactive" ? "dead" : "navsat";
  if (/\bISS\b|ZARYA|TIANHE|TIANGONG|WENTIAN|MENGTIAN|CSS /i.test(name)) return "station";
  if (/HUBBLE|HST/i.test(name)) return "hubble";
  if (/CALSPHERE|LAGEOS|STARLETTE|RIGIDSPHERE|LCS |EGP|AJISAI/i.test(name)) return "sphere";
  if (object.kind === "inactive") return "dead";
  return "satellite";
}

export function modelLabel(object) {
  const kind = modelClass(object);
  if (kind.startsWith("rocket")) {
    const waste = rocketWaste(object);
    return `${waste.vehicle} ${waste.stage}`;
  }
  if (kind === "debris") return `${debrisWaste(object).source} fragment`;
  if (kind === "starlink" || kind === "deadStarlink") return "Starlink flat-panel satellite";
  if (kind === "oneweb") return "OneWeb compact satellite";
  if (kind === "cubesat") return "CubeSat-class spacecraft";
  if (kind === "navsat") return "Navigation satellite with long solar wings";
  if (kind === "station") return "Station-class spacecraft";
  if (kind === "hubble") return "Hubble-class telescope";
  if (kind === "sphere") return "Calibration or geodetic sphere";
  if (kind === "dead") return "Decommissioned satellite bus";
  return "Satellite bus with solar wings";
}

export function wasteSummary(object) {
  if (object.kind === "rocket") {
    const waste = rocketWaste(object);
    return `${waste.waste}. ${waste.mass}.`;
  }
  if (object.kind === "debris") {
    const waste = debrisWaste(object);
    return `${waste.waste} from ${waste.source}. ${waste.event}.`;
  }
  if (object.kind === "inactive") return "Dead spacecraft bus, solar wings, and leftover antennas still in orbit.";
  return "Working spacecraft bus, solar arrays, and antennas.";
}

export function modelScale(object) {
  const rcs = object.rcs;
  if (rcs && rcs > 0) return Math.min(1.45, Math.max(0.7, Math.sqrt(rcs) * 0.28));
  const kind = modelClass(object);
  if (kind === "station") return 1.4;
  if (kind.startsWith("rocket")) return 1.15;
  if (kind === "debris") return 0.75;
  if (kind === "cubesat" || kind === "sphere") return 0.7;
  return 1;
}

function merge(parts) {
  const geometries = parts.map((item) => {
    const geometry = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry.clone();
    item.mesh.updateMatrix();
    geometry.applyMatrix4(item.mesh.matrix);
    return geometry;
  });
  const merged = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  for (const geometry of geometries) {
    positions.push(...geometry.attributes.position.array);
    if (geometry.attributes.normal) normals.push(...geometry.attributes.normal.array);
  }
  merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  if (normals.length) merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return merged;
}

function part(geometry, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  return { geometry, mesh };
}

export function createModelGeometry(kind) {
  if (kind === "rocketLong") {
    return merge([
      part(new THREE.CylinderGeometry(0.038, 0.042, 0.34, 12), [0, 0.02, 0]),
      part(new THREE.CylinderGeometry(0.02, 0.036, 0.07, 12), [0, -0.18, 0]),
      part(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), [0, 0.2, 0]),
    ]);
  }
  if (kind === "rocketCompact") {
    return merge([
      part(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12), [0, 0, 0]),
      part(new THREE.TorusGeometry(0.07, 0.016, 8, 16), [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(new THREE.CylinderGeometry(0.018, 0.03, 0.05, 10), [0, -0.08, 0]),
    ]);
  }
  if (kind === "rocket") {
    return merge([
      part(new THREE.CylinderGeometry(0.048, 0.052, 0.24, 12), [0, 0, 0]),
      part(new THREE.CylinderGeometry(0.026, 0.042, 0.06, 12), [0, -0.14, 0]),
      part(new THREE.CylinderGeometry(0.02, 0.02, 0.035, 8), [0, 0.135, 0]),
    ]);
  }
  if (kind === "debris") {
    return merge([
      part(new THREE.TetrahedronGeometry(0.06, 0), [0, 0, 0], [0.4, 0.2, 0.7]),
      part(new THREE.BoxGeometry(0.035, 0.012, 0.055), [0.03, 0.012, -0.01], [0.5, 0.3, 0.1]),
      part(new THREE.OctahedronGeometry(0.028, 0), [-0.025, -0.01, 0.02], [0.2, 0.8, 0.1]),
    ]);
  }
  if (kind === "starlink" || kind === "deadStarlink") {
    return merge([
      part(new THREE.BoxGeometry(0.13, 0.012, 0.07), [0, 0, 0]),
      part(new THREE.BoxGeometry(0.09, 0.008, 0.055), [0.1, 0, 0]),
    ]);
  }
  if (kind === "oneweb") {
    return merge([
      part(new THREE.BoxGeometry(0.06, 0.04, 0.05), [0, 0, 0]),
      part(new THREE.BoxGeometry(0.08, 0.006, 0.035), [0.08, 0, 0]),
      part(new THREE.BoxGeometry(0.08, 0.006, 0.035), [-0.08, 0, 0]),
    ]);
  }
  if (kind === "cubesat") {
    return merge([
      part(new THREE.BoxGeometry(0.04, 0.04, 0.06), [0, 0, 0]),
      part(new THREE.BoxGeometry(0.07, 0.004, 0.03), [0.05, 0, 0]),
    ]);
  }
  if (kind === "navsat") {
    return merge([
      part(new THREE.BoxGeometry(0.06, 0.06, 0.06), [0, 0, 0]),
      part(new THREE.BoxGeometry(0.16, 0.008, 0.05), [0.12, 0, 0]),
      part(new THREE.BoxGeometry(0.16, 0.008, 0.05), [-0.12, 0, 0]),
    ]);
  }
  if (kind === "station") {
    return merge([
      part(new THREE.CylinderGeometry(0.028, 0.028, 0.26, 10), [0, 0, 0], [0, 0, Math.PI / 2]),
      part(new THREE.BoxGeometry(0.34, 0.01, 0.07), [0, 0, 0]),
      part(new THREE.BoxGeometry(0.08, 0.05, 0.05), [0.02, 0.035, 0]),
      part(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), [0.1, 0, 0], [0, 0, Math.PI / 2]),
    ]);
  }
  if (kind === "hubble") {
    return merge([
      part(new THREE.CylinderGeometry(0.04, 0.045, 0.18, 14), [0, 0, 0], [0, 0, Math.PI / 2]),
      part(new THREE.BoxGeometry(0.12, 0.008, 0.04), [0, 0.05, 0]),
      part(new THREE.BoxGeometry(0.12, 0.008, 0.04), [0, -0.05, 0]),
    ]);
  }
  if (kind === "sphere") {
    return merge([part(new THREE.SphereGeometry(0.045, 12, 10), [0, 0, 0])]);
  }
  const dead = kind === "dead";
  return merge([
    part(new THREE.BoxGeometry(0.075, 0.055, 0.055), [0, 0, 0]),
    part(new THREE.BoxGeometry(0.12, 0.008, 0.048), [0.11, dead ? 0.01 : 0, 0], [0, 0, dead ? 0.35 : 0]),
    part(new THREE.BoxGeometry(0.12, 0.008, 0.048), [-0.11, dead ? -0.012 : 0, 0], [0, 0, dead ? -0.28 : 0]),
    part(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 6), [0, dead ? 0.028 : 0.048, 0]),
    part(new THREE.SphereGeometry(0.016, 8, 8), [0.02, -0.01, 0.03]),
  ]);
}

export const MODEL_CLASSES = [
  "satellite", "dead", "starlink", "deadStarlink", "oneweb", "cubesat",
  "navsat", "station", "hubble", "sphere", "rocket", "rocketLong", "rocketCompact", "debris",
];

export const MODEL_COLORS = {
  satellite: 0xd7f4ff,
  dead: 0xe2b56a,
  starlink: 0xb9d7ea,
  deadStarlink: 0xc4a46a,
  oneweb: 0xcfe4f2,
  cubesat: 0xd7f4ff,
  navsat: 0xe8f4ea,
  station: 0xf4efe4,
  hubble: 0xf0e6c8,
  sphere: 0xd0d5da,
  rocket: 0xe07a45,
  rocketLong: 0xe08955,
  rocketCompact: 0xd46b3c,
  debris: 0xc46a58,
};

function add(group, geometry, material, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  group.add(mesh);
  return mesh;
}

export function createDetailedModel(object) {
  const group = new THREE.Group();
  const kind = modelClass(object);
  const foil = new THREE.MeshStandardMaterial({ color: 0xd8c27a, metalness: 0.72, roughness: 0.32 });
  const bus = new THREE.MeshStandardMaterial({ color: 0xcfd8de, metalness: 0.45, roughness: 0.38 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a3328, metalness: 0.3, roughness: 0.55 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x1d3f78, metalness: 0.2, roughness: 0.4, emissive: 0x0b1c3a, emissiveIntensity: 0.25 });
  const deadPanel = new THREE.MeshStandardMaterial({ color: 0x4a4030, metalness: 0.15, roughness: 0.7 });
  const tank = new THREE.MeshStandardMaterial({ color: 0xc56a3a, metalness: 0.55, roughness: 0.35 });
  const nozzle = new THREE.MeshStandardMaterial({ color: 0x2a2420, metalness: 0.7, roughness: 0.28 });
  const shard = new THREE.MeshStandardMaterial({ color: 0xa85a4c, metalness: 0.5, roughness: 0.48 });

  if (kind.startsWith("rocket")) {
    const long = kind === "rocketLong";
    const compact = kind === "rocketCompact";
    const height = long ? 2.4 : compact ? 0.9 : 1.7;
    add(group, new THREE.CylinderGeometry(0.38, 0.42, height, 24), tank, [0, 0, 0]);
    add(group, new THREE.CylinderGeometry(0.43, 0.43, 0.06, 24), foil, [0, height * 0.28, 0]);
    add(group, new THREE.CylinderGeometry(0.43, 0.43, 0.06, 24), foil, [0, -height * 0.28, 0]);
    add(group, new THREE.CylinderGeometry(0.16, 0.32, 0.42, 20), nozzle, [0, -height / 2 - 0.18, 0]);
    add(group, new THREE.CylinderGeometry(0.12, 0.12, 0.16, 12), dark, [0, height / 2 + 0.08, 0]);
    if (compact) add(group, new THREE.TorusGeometry(0.62, 0.12, 10, 24), tank, [0, 0, 0], [Math.PI / 2, 0, 0]);
    return group;
  }

  if (kind === "debris") {
    add(group, new THREE.TetrahedronGeometry(0.7, 0), shard, [0, 0, 0], [0.4, 0.3, 0.8]);
    add(group, new THREE.BoxGeometry(0.45, 0.08, 0.7), dark, [0.35, 0.1, -0.1], [0.5, 0.2, 0.3]);
    add(group, new THREE.OctahedronGeometry(0.28, 0), foil, [-0.3, -0.12, 0.18], [0.2, 0.7, 0.1]);
    return group;
  }

  if (kind === "starlink" || kind === "deadStarlink") {
    add(group, new THREE.BoxGeometry(1.5, 0.08, 0.8), kind === "deadStarlink" ? dark : bus, [0, 0, 0]);
    add(group, new THREE.BoxGeometry(1.15, 0.04, 0.7), kind === "deadStarlink" ? deadPanel : panel, [1.2, 0, 0]);
    return group;
  }

  if (kind === "sphere") {
    add(group, new THREE.SphereGeometry(0.7, 24, 18), bus, [0, 0, 0]);
    return group;
  }

  if (kind === "hubble") {
    add(group, new THREE.CylinderGeometry(0.42, 0.48, 2.1, 24), foil, [0, 0, 0], [0, 0, Math.PI / 2]);
    add(group, new THREE.BoxGeometry(1.4, 0.05, 0.45), panel, [0, 0.55, 0]);
    add(group, new THREE.BoxGeometry(1.4, 0.05, 0.45), panel, [0, -0.55, 0]);
    return group;
  }

  if (kind === "station") {
    add(group, new THREE.CylinderGeometry(0.28, 0.28, 2.6, 16), bus, [0, 0, 0], [0, 0, Math.PI / 2]);
    add(group, new THREE.BoxGeometry(3.4, 0.06, 0.7), panel, [0, 0, 0]);
    add(group, new THREE.BoxGeometry(0.7, 0.4, 0.45), foil, [0.15, 0.32, 0]);
    add(group, new THREE.CylinderGeometry(0.18, 0.18, 0.9, 12), bus, [1.05, 0, 0], [0, 0, Math.PI / 2]);
    return group;
  }

  const dead = kind === "dead" || object.kind === "inactive";
  const wing = dead ? deadPanel : panel;
  const body = dead ? dark : foil;
  const span = kind === "navsat" ? 1.7 : kind === "cubesat" ? 0.7 : kind === "oneweb" ? 1.0 : 1.25;
  const busSize = kind === "cubesat" ? [0.38, 0.38, 0.55] : kind === "oneweb" ? [0.55, 0.38, 0.48] : [0.7, 0.52, 0.52];
  add(group, new THREE.BoxGeometry(...busSize), body, [0, 0, 0]);
  add(group, new THREE.BoxGeometry(span, 0.04, 0.42), wing, [span * 0.72, dead ? 0.08 : 0, 0], [0, 0, dead ? 0.4 : 0]);
  add(group, new THREE.BoxGeometry(span, 0.04, 0.42), wing, [-span * 0.72, dead ? -0.1 : 0, 0], [0, 0, dead ? -0.32 : 0]);
  add(group, new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8), bus, [0, 0.42, 0]);
  add(group, new THREE.SphereGeometry(0.16, 12, 10), bus, [0.18, -0.08, 0.28]);
  return group;
}
