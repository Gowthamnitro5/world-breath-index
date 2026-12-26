import test from "node:test";
import assert from "node:assert/strict";
import { band, breathIndex, compassFromDeg, stagnation } from "../src/score.js";

test("stagnation is full in calm air and gone at 12 km/h", () => {
  assert.equal(stagnation(0), 1);
  assert.equal(stagnation(6), 0.5);
  assert.equal(stagnation(12), 0);
  assert.equal(stagnation(30), 0);
});

test("breath index matches the published formula", () => {
  assert.equal(breathIndex(100, 0), 190);
  assert.equal(breathIndex(100, 12), 100);
  assert.equal(breathIndex(100, 30), 100);
  assert.equal(breathIndex(100, 6), 145);
});

test("bands follow the breath index thresholds", () => {
  assert.equal(band(10), "Clear");
  assert.equal(band(20), "Moderate");
  assert.equal(band(45), "Stressed");
  assert.equal(band(90), "Unhealthy");
  assert.equal(band(150), "Severe");
});

test("compass wraps across north", () => {
  assert.equal(compassFromDeg(0), "N");
  assert.equal(compassFromDeg(348), "NNW");
  assert.equal(compassFromDeg(360), "N");
  assert.equal(compassFromDeg(-12), "NNW");
});
