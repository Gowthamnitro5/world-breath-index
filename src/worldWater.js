export async function loadWorldWater() {
  const res = await fetch(`${import.meta.env.BASE_URL}derived/world-water.json`, { cache: "no-store" });
  if (!res.ok) throw new Error("World water bodies did not load.");
  return res.json();
}

export function rankedWaterBodies(bodies, limit = 40) {
  return [...bodies]
    .filter((body) => body.score != null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
