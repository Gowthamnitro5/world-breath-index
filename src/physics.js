import RAPIER from "@dimforge/rapier3d-compat";
import { windVector } from "./geo.js";

const MAX_PUFFS = 180;

export async function createPhysics() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -0.12, z: 0 });
  world.timestep = 1 / 60;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.08, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.08, 10).setFriction(0.9), ground);
  return { world, puffs: [], spawnClock: 0 };
}

function sourcePoints(city, sources) {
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
      .setLinearDamping(0.35)
      .setAngularDamping(0.8),
  );
  state.world.createCollider(RAPIER.ColliderDesc.ball(0.08).setDensity(0.18).setRestitution(0.05), body);
  return { body, kind: source.kind, age: 0, mesh: null };
}

export function stepPhysics(state, dt, city, sources) {
  const points = sourcePoints(city, sources);
  state.spawnClock += dt;
  if (state.spawnClock > 0.035 && points.length) {
    state.spawnClock = 0;
    const source = points[Math.floor(Math.random() * points.length)];
    state.puffs.push(spawnPuff(state, source));
  }

  const wind = windVector(city.windFrom, city.windKmh);
  const stagnant = city.windKmh < 3.2 ? 0.35 : 1;
  for (const puff of state.puffs) {
    puff.body.resetForces(true);
    puff.body.addForce({
      x: wind.x * stagnant * 0.55,
      y: 0.22 + Math.random() * 0.05,
      z: wind.z * stagnant * 0.55,
    }, true);
    puff.age += dt;
  }

  state.world.step();
  state.puffs = state.puffs.filter((puff) => {
    const p = puff.body.translation();
    const dead = puff.age > 12 || p.y < -0.2 || p.y > 4.5 || Math.hypot(p.x, p.z) > 9;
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
