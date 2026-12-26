export async function loadCityBuildings() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}derived/city-buildings.json`, { cache: "no-store" });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.includes("json")) return { cities: {} };
    const payload = await res.json();
    return payload?.cities ? payload : { cities: {} };
  } catch {
    return { cities: {} };
  }
}
