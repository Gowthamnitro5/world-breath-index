import test from "node:test";
import assert from "node:assert/strict";
import { waterBand, waterColor } from "../src/water.js";

test("water bands and colors follow the pollution score", () => {
  assert.equal(waterBand(null), "No chemistry reading");
  assert.equal(waterBand(10), "Cleaner water");
  assert.equal(waterBand(25), "Stressed");
  assert.equal(waterBand(45), "Polluted");
  assert.equal(waterBand(70), "Severely polluted");
  assert.equal(waterColor(null), 0x6f93a8);
  assert.equal(waterColor(80), 0xc45c4a);
});
