import test from "node:test";
import assert from "node:assert/strict";
import { fractalLine, fractalRing, riverBranches } from "../src/fractal.js";

test("fractal line keeps the endpoints and adds midpoints", () => {
  const line = fractalLine([{ x: 0, z: 0 }, { x: 4, z: 0 }], 2, 0.2);
  assert.deepEqual(line[0], { x: 0, z: 0 });
  assert.deepEqual(line.at(-1), { x: 4, z: 0 });
  assert.equal(line.length, 5);
});

test("fractal ring closes and river branches stay attached", () => {
  const ring = fractalRing([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 2 }], 1, 0.1);
  assert.deepEqual(ring[0], ring.at(-1));
  const branches = riverBranches([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 0 }, { x: 4, z: 0 }], 2);
  assert.equal(branches.length, 2);
  assert.ok(branches[0].length > 2);
});
