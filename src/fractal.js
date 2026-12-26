function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function midpoint(a, b, seed, roughness) {
  const mx = (a.x + b.x) / 2;
  const mz = (a.z + b.z) / 2;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const offset = (hash(seed) - 0.5) * roughness * len;
  return {
    x: mx + (-dz / len) * offset,
    z: mz + (dx / len) * offset,
  };
}

export function fractalLine(points, depth = 3, roughness = 0.22) {
  let current = points;
  for (let level = 0; level < depth; level += 1) {
    const next = [current[0]];
    for (let i = 0; i < current.length - 1; i += 1) {
      next.push(midpoint(current[i], current[i + 1], i + level * 97 + points.length, roughness / (level + 1)));
      next.push(current[i + 1]);
    }
    current = next;
  }
  return current;
}

export function fractalRing(points, depth = 3, roughness = 0.18) {
  const closed = points[0].x === points.at(-1).x && points[0].z === points.at(-1).z
    ? points
    : [...points, points[0]];
  return fractalLine(closed, depth, roughness);
}

export function riverBranches(points, count = 4) {
  const branches = [];
  if (points.length < 4) return branches;
  for (let i = 0; i < count; i += 1) {
    const idx = 1 + Math.floor(((i + 1) / (count + 1)) * (points.length - 2));
    const origin = points[idx];
    const prev = points[idx - 1];
    const dx = origin.x - prev.x;
    const dz = origin.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const side = i % 2 === 0 ? 1 : -1;
    const reach = 0.35 + hash(i + 3) * 0.55;
    const tip = {
      x: origin.x + (-dz / len) * side * reach + (dx / len) * 0.18,
      z: origin.z + (dx / len) * side * reach + (dz / len) * 0.18,
    };
    branches.push(fractalLine([origin, tip], 3, 0.35));
  }
  return branches;
}
