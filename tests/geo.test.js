import test from "node:test";
import assert from "node:assert/strict";
import { hazeColor, latLonToVec3, localPoint, windVector } from "../src/geo.js";

test("local city points put east to the right and north upward", () => {
  const city = { lat: 10, lon: 20 };
  assert.deepEqual(localPoint(city, 10, 21), { x: 7.5, z: -0 });
  assert.equal(localPoint(city, 11, 20).z, -7.5);
});

test("wind vector blows opposite the reported wind-from direction", () => {
  const northWind = windVector("N", 12);
  assert.ok(northWind.z > 0);
  const eastWind = windVector("E", 12);
  assert.ok(eastWind.x < 0);
});

test("globe projection keeps the poles on the y axis", () => {
  const north = latLonToVec3(90, 0, 4);
  assert.ok(Math.abs(north.y - 4) < 1e-9);
  assert.ok(Math.abs(north.x) < 1e-9);
});

test("haze color darkens as PM2.5 rises", () => {
  assert.equal(hazeColor(5), 0x8fb4c9);
  assert.equal(hazeColor(20), 0xc4b48a);
  assert.equal(hazeColor(40), 0xe0a15a);
  assert.equal(hazeColor(90), 0xd4653a);
});
