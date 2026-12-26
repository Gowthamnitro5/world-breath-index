import RAPIER from "@dimforge/rapier3d-compat";
import { windVector } from "./geo.js";

const MAX_PUFFS = 240;
// One puff every SPAWN_EVERY seconds keeps each puff alive ~14 s at the cap,
// long enough for still air to visibly fill the bowl.
const SPAWN_EVERY = 0.06;

export async function createPhysics() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -0.12, z: 0 });
  world.timestep = 1 / 60;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.08, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.08, 10).setFriction(0.9), ground);
  return { world, puffs: [], spawnClock: 0 };
}

function sourcePoints(city, sources, mapped = []) {
  if (mapped.length) {
    return mapped
      .filter((point) => sources[point.kind])
      .map((point) => ({
        kind: point.kind,
        x: point.x,
        z: point.z,
        lift: point.kind === "fire" ? 1.05 : point.kind === "industry" ? 0.7 : 0.35,
      }));
  }
  const points = [];
  if (sources.traffic) {
    points.push({ kind: "traffic", x: 0, z: 0, lift: 0.35 });
  }
  if (sources.industry) {
    points.push({ kind: "industry", x: 0.7, z: 0.35, lift: 0.7 });
    points.push({ kind: "industry", x: -0.55, z: 0.45, lift: 0.65 });
  }
  if (sources.fire) {
    const wind = windVector(city.windFrom, city.windKmh);
    const mag = Math.hypot(wind.x, wind.z) || 1;
    points.push({
      kind: "fire",
      x: -wind.x / mag * 2.4,
      z: -wind.z / mag * 2.4,
      lift: 1.05,
    });
  }
  return points;
}

function spawnPuff(state, source) {
  if (state.puffs.length >= MAX_PUFFS) {
    const old = state.puffs.shift();
    state.world.removeRigidBody(old.body);
    old.mesh?.parent?.remove(old.mesh);
  }
  const body = state.world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(source.x + (Math.random() - 0.5) * 0.18, source.lift, source.z + (Math.random() - 0.5) * 0.18)
      .setLinearDamping(0.85)
      .setAngularDamping(0.8),
  );
  state.world.createCollider(RAPIER.ColliderDesc.ball(0.08).setDensity(0.18).setRestitution(0.05), body);
  return { body, kind: source.kind, age: 0, mesh: null };
}

export function stepPhysics(state, dt, city, sources, mapped = []) {
  const points = sourcePoints(city, sources, mapped);
  state.spawnClock += dt;
  if (state.spawnClock > SPAWN_EVERY && points.length) {
    state.spawnClock = 0;
    const source = points[Math.floor(Math.random() * points.length)];
    state.puffs.push(spawnPuff(state, source));
  }

  // Steer each puff's velocity toward the wind drift. Puffs are nearly
  // massless, so forces would fling them out of view. Still air
  // (stagnation -> 1) barely carries smoke away, so it piles up in the bowl.
  const wind = windVector(city.windFrom, city.windKmh);
  const stagnation = Math.min(1, Math.max(0, (12 - city.windKmh) / 12));
  const carry = 1 - 0.8 * stagnation;
  const rise = 0.22 - 0.14 * stagnation;
  for (const puff of state.puffs) {
    const v = puff.body.linvel();
    const ease = Math.min(1, dt * 2);
    puff.body.setLinvel({
      x: v.x + (wind.x * carry + (Math.random() - 0.5) * 0.06 - v.x) * ease,
      y: v.y + (rise + Math.random() * 0.04 - v.y) * ease,
      z: v.z + (wind.z * carry + (Math.random() - 0.5) * 0.06 - v.z) * ease,
    }, true);
    puff.age += dt;
  }

  state.world.step();
  state.puffs = state.puffs.filter((puff) => {
    const p = puff.body.translation();
    const dead = puff.age > 16 || p.y < -0.2 || p.y > 5.2 || Math.hypot(p.x, p.z) > 8;
    if (dead) {
      state.world.removeRigidBody(puff.body);
      puff.mesh?.parent?.remove(puff.mesh);
    }
    return !dead;
  });
}

export function resetPuffs(state) {
  for (const puff of state.puffs) {
    state.world.removeRigidBody(puff.body);
    puff.mesh?.parent?.remove(puff.mesh);
  }
  state.puffs = [];
  state.spawnClock = 0;
}

export function seedPuffs(state, city, sources, mapped = [], count = 70) {
  const points = sourcePoints(city, sources, mapped);
  if (!points.length) return;
  for (let i = 0; i < count; i += 1) {
    const puff = spawnPuff(state, points[i % points.length]);
    puff.age = Math.random() * 6;
    state.puffs.push(puff);
  }
}

export function cityLoad(state) {
  let load = 0;
  for (const puff of state.puffs) {
    const p = puff.body.translation();
    const d = Math.hypot(p.x, p.z);
    if (d < 1.8) load += 1 - d / 1.8;
  }
  return load;
}
