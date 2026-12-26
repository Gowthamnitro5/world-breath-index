import test from "node:test";
import assert from "node:assert/strict";
import { forecastText } from "../src/forecast.js";

test("forecast text reports missing hours", () => {
  assert.equal(forecastText({}), "24-hour forecast unavailable");
  assert.equal(forecastText({ forecast: { change: null } }), "24-hour forecast unavailable");
});

test("forecast text calls a drop better and a rise worse", () => {
  assert.match(forecastText({ forecast: { change: -8, laterPm25: 15, peakPm25: 40 } }), /better than now/);
  assert.match(forecastText({ forecast: { change: 9, laterPm25: 40, peakPm25: 55 } }), /worse than now/);
  assert.match(forecastText({ forecast: { change: 1, laterPm25: 18, peakPm25: 22 } }), /about the same/);
});
