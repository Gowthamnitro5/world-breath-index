export async function loadConstellations() {
  const res = await fetch(`${import.meta.env.BASE_URL}derived/constellations.json`, { cache: "no-store" });
  if (!res.ok) throw new Error("Constellation catalog did not load.");
  return res.json();
}

export function constellationRecord(catalog, object) {
  if (!catalog || !object) return null;
  return catalog.byNorad?.[object.norad] ?? null;
}

export function liveMembers(catalog, objects, constellationId) {
  return objects
    .filter((object) => catalog?.byNorad?.[object.norad]?.constellation === constellationId)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export function retirementText(record) {
  if (!record) return "Constellation and design life unknown";
  const bits = [];
  if (record.constellationName) bits.push(record.constellationName);
  if (record.launch) bits.push(`launched ${record.launch}`);
  if (record.ageYears != null) bits.push(`${record.ageYears} years old`);
  if (record.designLife != null) bits.push(`design life ${record.designLife} years`);
  if (record.kind === "inactive") bits.push("already retired, still in orbit");
  else if (record.pastLife) bits.push("past design life");
  else if (record.retireOn) bits.push(`estimated retirement ${record.retireOn}`);
  else bits.push("retirement date unknown");
  return bits.join(" · ");
}
