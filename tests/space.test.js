import test from "node:test";
import assert from "node:assert/strict";
import { collisionThreat, reentryThreat } from "../src/space.js";

test("reentry threat rises as the orbit gets lower", () => {
  assert.equal(reentryThreat({}, 160).level, "high");
  assert.equal(reentryThreat({}, 300).level, "watch");
  assert.equal(reentryThreat({}, 800).level, "low");
});

test("collision threat uses the nearest tracked distance", () => {
  assert.equal(collisionThreat(null).level, "unknown");
  assert.equal(collisionThreat({ km: 12, object: { name: "DEB" } }).level, "high");
  assert.equal(collisionThreat({ km: 40, object: { name: "DEB" } }).level, "watch");
  assert.equal(collisionThreat({ km: 240, object: { name: "DEB" } }).level, "low");
});
