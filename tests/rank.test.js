import test from "node:test";
import assert from "node:assert/strict";
import { downwindOf, downwindPath, downwindText, rankStory, withRanks } from "../src/rank.js";

const mexico = { id: "mexicocity", name: "Mexico City", lat: 19.43, lon: -99.13, windFrom: "E", pm25: 16, aqi: 66 };
const westCity = { id: "west", name: "West City", lat: 19.43, lon: -100.4, pm25: 22 };
const eastCity = { id: "east", name: "East City", lat: 19.43, lon: -97.8, pm25: 18 };
const farWest = { id: "far", name: "Far West", lat: 19.43, lon: -112, pm25: 40 };

test("withRanks assigns breath order and AQI order separately", () => {
  const ranked = withRanks([
    { id: "a", aqi: 40 },
    { id: "b", aqi: 90 },
    { id: "c", aqi: 10 },
  ]);
  assert.deepEqual(ranked.map((city) => city.breathRank), [1, 2, 3]);
  assert.equal(ranked.find((city) => city.id === "b").aqiRank, 1);
  assert.equal(ranked.find((city) => city.id === "c").aqiRank, 3);
});

test("downwind path follows the wind and ignores cities behind or too far", () => {
  const path = downwindPath(mexico, [mexico, westCity, eastCity, farWest]);
  assert.deepEqual(path.map((row) => row.city.id), ["west"]);
  assert.equal(downwindOf(mexico, [mexico, eastCity]), null);
});

test("downwind text names the cities in the path", () => {
  assert.match(downwindText(mexico, [mexico, westCity]), /West City/);
  assert.match(downwindText(mexico, [mexico, eastCity]), /no ranked city/);
});

test("rank story explains a gap between breath rank and AQI rank", () => {
  assert.match(rankStory({ name: "Delhi", breathRank: 1, aqiRank: 6 }), /worse for trapped air/);
  assert.match(rankStory({ name: "Delhi", breathRank: 6, aqiRank: 1 }), /worse on AQI/);
  assert.match(rankStory({ name: "Delhi", breathRank: 2, aqiRank: 3 }), /about the same/);
});
