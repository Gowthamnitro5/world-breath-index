import * as satellite from "./satellite-api.js";
import { latLonToVec3 } from "./geo.js";

const EARTH_KM = 6371;
export const EARTH_RADIUS = 4.15;
export const SPACE_KINDS = ["active", "inactive", "rocket", "debris", "unknown"];

function unpack(row) {
  const [norad, name, kind, owner, epoch, meanMotion, eccentricity, inclination, raan, argp, meanAnomaly, bstar, mmDot, mmDDot, rcs] = row;
  const satrec = satellite.json2satrec({
    OBJECT_NAME: name,
    OBJECT_ID: "",
    EPOCH: epoch,
    MEAN_MOTION: meanMotion,
    ECCENTRICITY: eccentricity,
    INCLINATION: inclination,
    RA_OF_ASC_NODE: raan,
    ARG_OF_PERICENTER: argp,
    MEAN_ANOMALY: meanAnomaly,
    EPHEMERIS_TYPE: 0,
    CLASSIFICATION_TYPE: "U",
    NORAD_CAT_ID: norad,
    ELEMENT_SET_NO: 999,
    REV_AT_EPOCH: 0,
    BSTAR: bstar,
    MEAN_MOTION_DOT: mmDot,
    MEAN_MOTION_DDOT: mmDDot,
  });
  return { norad, name, kind, owner, satrec, meanMotion, rcs };
}

export async function loadSpaceCatalog() {
  const res = await fetch(`${import.meta.env.BASE_URL}derived/space.json`, { cache: "no-store" });
  if (!res.ok) throw new Error("Space catalog did not load.");
  const payload = await res.json();
  return {
    census: payload.census,
    generatedAt: payload.generatedAt,
    source: payload.source,
    objects: payload.objects.map(unpack),
  };
}

function headingFrom(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2))
    - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(((deg + 360) % 360) / 45) % 8];
}

export function propagateObject(object, date) {
  const state = satellite.propagate(object.satrec, date);
  if (!state?.position || !state?.velocity) return null;
  const gmst = satellite.gstime(date);
  const geo = satellite.eciToGeodetic(state.position, gmst);
  const lat = satellite.degreesLat(geo.latitude);
  const lon = satellite.degreesLong(geo.longitude);
  const radius = EARTH_RADIUS * (1 + Math.max(geo.height, 160) / EARTH_KM);
  const speed = Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z);
  return {
    ...latLonToVec3(lat, lon, radius),
    lat,
    lon,
    height: geo.height,
    speed,
  };
}

export function motionDetails(object, date) {
  const now = propagateObject(object, date);
  if (!now) return null;
  const later = propagateLite(object, new Date(date.getTime() + 20000));
  return {
    ...now,
    heading: later ? headingFrom(now.lat, now.lon, later.lat, later.lon) : "—",
  };
}

function propagateLite(object, date) {
  const state = satellite.propagate(object.satrec, date);
  if (!state?.position) return null;
  const geo = satellite.eciToGeodetic(state.position, satellite.gstime(date));
  return {
    lat: satellite.degreesLat(geo.latitude),
    lon: satellite.degreesLong(geo.longitude),
  };
}

export function orbitPath(object, date, steps = 90) {
  const periodMin = object.meanMotion ? 1440 / object.meanMotion : 90;
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const when = new Date(date.getTime() + (i / steps) * periodMin * 60000);
    const pos = propagateObject(object, when);
    if (pos) points.push(pos);
  }
  return points;
}

export function perigeeKm(object) {
  if (!object.satrec?.a || object.satrec.ecco == null) return null;
  return (object.satrec.a * (1 - object.satrec.ecco) - 1) * EARTH_KM;
}

export function reentryThreat(object, height) {
  const perigee = perigeeKm(object);
  if ((height != null && height < 180) || (perigee != null && perigee < 150)) {
    return { level: "high", text: "Low enough to reenter and fall to Earth" };
  }
  if ((height != null && height < 350) || (perigee != null && perigee < 250)) {
    return { level: "watch", text: "Low orbit. Drag can pull it down toward land" };
  }
  return { level: "low", text: "High enough to stay in orbit for now" };
}

export function nearestNeighbor(object, objects) {
  if (!object.last) return null;
  let best = null;
  for (const other of objects) {
    if (other.norad === object.norad || !other.last) continue;
    const sceneDist = Math.hypot(
      object.last.x - other.last.x,
      object.last.y - other.last.y,
      object.last.z - other.last.z,
    );
    const km = (sceneDist / EARTH_RADIUS) * EARTH_KM;
    if (!best || km < best.km) best = { object: other, km };
  }
  return best;
}

export function collisionThreat(nearest) {
  if (!nearest) return { level: "unknown", text: "No nearby track" };
  if (nearest.km < 25) return { level: "high", text: `Close pass ${nearest.km.toFixed(1)} km from ${nearest.object.name}` };
  if (nearest.km < 100) return { level: "watch", text: `Nearest object ${nearest.km.toFixed(0)} km away: ${nearest.object.name}` };
  return { level: "low", text: `Nearest object ${nearest.km.toFixed(0)} km away` };
}
