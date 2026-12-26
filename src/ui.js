import { band } from "./score.js";
import { downwindOf, downwindPath, downwindText, rankStory } from "./rank.js";
import { forecastText } from "./forecast.js";
import { waterBand } from "./water.js";
import { collisionThreat, nearestNeighbor, reentryThreat } from "./space.js";
import { modelLabel, wasteSummary } from "./orbitModels.js";
import { constellationRecord, liveMembers, retirementText } from "./constellations.js";
import { drawWaterFractal, waterDetailModel } from "./waterDetail.js";

const KIND_LABEL = {
  active: "Commissioned satellite",
  inactive: "Decommissioned satellite",
  rocket: "Rocket body",
  debris: "Debris",
  unknown: "Unclassified object",
};

export function createUi({ onCity, onOpenCity, onWaterBody, onToggle, onShare, onWorld, onSpaceFilter, onMedium, onRoom, onConstellation, onConstellationClear, onConstellationMember }) {
  const list = document.querySelector("#city-list");
  const cityName = document.querySelector("#city-name");
  const pmValue = document.querySelector("#pm-value");
  const bandEl = document.querySelector("#band");
  const breathRank = document.querySelector("#breath-rank");
  const aqiRank = document.querySelector("#aqi-rank");
  const wind = document.querySelector("#wind");
  const stats = document.querySelector("#stats");
  const story = document.querySelector("#story");
  const share = document.querySelector("#share");
  const worldBtn = document.querySelector("#world");
  const openCityBtn = document.querySelector("#open-city");
  const status = document.querySelector("#status");
  const labOnly = document.querySelectorAll("[data-lab]");
  const spaceRail = document.querySelector(".space-rail");
  const rankTitle = document.querySelector("#rank-title");
  const airBtn = document.querySelector("#mode-air");
  const waterBtn = document.querySelector("#mode-water");
  const orbitBtn = document.querySelector("#mode-orbit");
  const waterList = document.querySelector("#water-list");

  share.addEventListener("click", onShare);
  worldBtn.addEventListener("click", onWorld);
  openCityBtn.addEventListener("click", () => onOpenCity?.());
  airBtn.addEventListener("click", () => onRoom("air"));
  waterBtn.addEventListener("click", () => onRoom("water"));
  orbitBtn.addEventListener("click", () => onRoom("orbit"));
  document.querySelectorAll(".lab-tools button").forEach((button) => {
    button.addEventListener("click", () => {
      button.classList.toggle("on");
      onToggle(button.dataset.source, button.classList.contains("on"));
    });
  });
  document.querySelectorAll("#space-filters button").forEach((button) => {
    button.addEventListener("click", () => {
      button.classList.toggle("on");
      onSpaceFilter(button.dataset.kind, button.classList.contains("on"));
    });
  });

  // Lab smoke comes from mapped features near the city (OSM roads and
  // industry, FIRMS fires), not a measured source split.
  function nearby(active) {
    const names = { traffic: "roads", industry: "industry", fire: "fires" };
    return active.map((kind) => names[kind] ?? kind).join(", ");
  }

  function setStatus(text) {
    status.textContent = text;
  }

  function setMedium(medium) {
    setRoom(medium === "water" ? "water" : "air");
  }

  let currentRoom = "air";

  function setRoom(room) {
    currentRoom = room;
    document.body.dataset.room = room;
    airBtn.classList.toggle("on", room === "air");
    waterBtn.classList.toggle("on", room === "water");
    orbitBtn.classList.toggle("on", room === "orbit");
    rankTitle.textContent = room === "water"
      ? "Polluted water bodies, worst first"
      : room === "orbit"
        ? "Orbit room"
        : "Trapped air, worst first";
    list.hidden = room !== "air";
    waterList.hidden = room !== "water";
    document.querySelector("#orbit-room").hidden = room !== "orbit";
    document.querySelector("#water-room").hidden = room !== "water";
    document.querySelector(".rank-rail").hidden = room === "orbit";
    spaceRail.hidden = room === "air";
    const detail = document.querySelector("#water-detail");
    if (room !== "water") detail.hidden = true;
    openCityBtn.hidden = room !== "air";
  }

  function renderWorldWater(catalog) {
    document.querySelector("#water-total").textContent = catalog.counts.bodies.toLocaleString();
    document.querySelector("#water-note").textContent = `${catalog.counts.rivers.toLocaleString()} rivers and ${catalog.counts.lakes.toLocaleString()} lakes. ${catalog.counts.measured.toLocaleString()} have nearby GRQA chemistry.`;
    document.querySelector("#water-census").innerHTML = `
      <div><dt>Rivers</dt><dd>${catalog.counts.rivers.toLocaleString()}</dd></div>
      <div><dt>Lakes</dt><dd>${catalog.counts.lakes.toLocaleString()}</dd></div>
      <div><dt>With pollution reading</dt><dd>${catalog.counts.measured.toLocaleString()}</dd></div>
    `;
  }

  function renderWaterList(bodies, selectedId) {
    waterList.innerHTML = "";
    bodies.forEach((body, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.body = body.id;
      button.classList.toggle("active", body.id === selectedId);
      button.innerHTML = `<span class="n">${i + 1}</span><span>${body.name}</span><span class="score">${body.score.toFixed(0)}</span>`;
      button.addEventListener("click", () => onWaterBody?.(body.id));
      waterList.appendChild(button);
    });
    const activeBody = waterList.querySelector("button.active");
    if (activeBody) waterList.scrollLeft = activeBody.offsetLeft - (waterList.clientWidth - activeBody.offsetWidth) / 2;
  }

  function renderOrbitStory(count) {
    document.querySelector("#forecast").hidden = true;
    document.querySelector("#downwind-path").hidden = true;
    cityName.textContent = "Earth orbit";
    pmValue.textContent = count ? count.toLocaleString() : "—";
    bandEl.textContent = "Objects still in orbit";
    document.querySelector(".story-compare div:nth-child(1) span").textContent = "Commissioned";
    document.querySelector(".story-compare div:nth-child(2) span").textContent = "Rocket bodies";
    document.querySelector(".story-compare div:nth-child(3) span").textContent = "Debris";
    breathRank.textContent = document.querySelector("#count-active")?.textContent || "—";
    aqiRank.textContent = document.querySelector("#count-rocket")?.textContent || "—";
    wind.textContent = document.querySelector("#count-debris")?.textContent || "—";
    stats.innerHTML = "";
    story.textContent = "Click a satellite, rocket body, or debris fragment. Open a constellation to see every member and its retirement estimate.";
  }

  function renderWaterDetail(body) {
    const panel = document.querySelector("#water-detail");
    if (!body) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const model = waterDetailModel(body);
    drawWaterFractal(document.querySelector("#water-fractal"), body);
    const causes = model.causes.length
      ? model.causes.map((cause) => `
          <div>
            <strong>${cause.name}</strong>
            <span>${cause.reading} · contributes ${cause.part.toFixed(0)} to the score</span>
            <span>${cause.why}</span>
          </div>
        `).join("")
      : "<p>No chemistry reading is attached, so the pollution cause is unknown.</p>";
    document.querySelector("#water-detail-copy").innerHTML = `
      <strong>${body.name}</strong>
      <span>${body.kind} · Natural Earth rank ${body.rank} · ${model.band}</span>
      <span>${model.lengthKm.toFixed(1)} km drawn path · ${body.path.length} fractal points</span>
      <span>Center ${body.lat.toFixed(3)}, ${body.lon.toFixed(3)}</span>
      <span>Start ${model.start[1].toFixed(3)}, ${model.start[0].toFixed(3)} · end ${model.end[1].toFixed(3)}, ${model.end[0].toFixed(3)}</span>
      <span>${body.country || "Country unknown"} · ${body.site || "No nearby station"}${body.observedAt ? ` · ${body.observedAt}` : ""}</span>
      <span>Score ${body.score == null ? "—" : body.score.toFixed(0)} from dissolved oxygen, nitrate, BOD, and pH</span>
      <div class="water-causes">${causes}</div>
    `;
  }

  function renderWaterPick(body) {
    const pick = document.querySelector("#water-pick");
    renderWaterDetail(body);
    if (!body) {
      pick.textContent = "Click a river or lake on Earth to read its chemistry.";
      cityName.textContent = "Earth water";
      pmValue.textContent = "—";
      bandEl.textContent = "World water fractals";
      story.textContent = "Every mapped river and lake is drawn on the globe. Color follows the nearest GRQA chemistry station.";
      document.querySelector(".story-compare div:nth-child(1) span").textContent = "Rivers and lakes";
      document.querySelector(".story-compare div:nth-child(2) span").textContent = "With chemistry";
      document.querySelector(".story-compare div:nth-child(3) span").textContent = "Source";
      breathRank.textContent = "3,808";
      aqiRank.textContent = "1,875";
      wind.textContent = "GRQA";
      stats.innerHTML = "";
      return;
    }
    cityName.textContent = body.name;
    pmValue.textContent = body.score == null ? "—" : body.score.toFixed(0);
    bandEl.textContent = body.score == null ? "No chemistry reading" : body.score >= 70 ? "Severely polluted" : body.score >= 45 ? "Polluted" : body.score >= 25 ? "Stressed" : "Cleaner water";
    document.querySelector(".story-compare div:nth-child(1) span").textContent = "Dissolved oxygen";
    document.querySelector(".story-compare div:nth-child(2) span").textContent = "Nitrate";
    document.querySelector(".story-compare div:nth-child(3) span").textContent = "pH";
    breathRank.textContent = body.do != null ? `${body.do.toFixed(1)} mg/L` : "—";
    aqiRank.textContent = body.no3 != null ? `${body.no3.toFixed(2)} mg/L` : "—";
    wind.textContent = body.ph != null ? body.ph.toFixed(2) : "—";
    stats.innerHTML = `
      <div><dt>Kind</dt><dd>${body.kind}</dd></div>
      <div><dt>Station</dt><dd>${body.site || "none nearby"}</dd></div>
      <div><dt>Observed</dt><dd>${body.observedAt || "—"}</dd></div>
      <div><dt>BOD</dt><dd>${body.bod != null ? `${body.bod.toFixed(2)} mg/L` : "—"}</dd></div>
    `;
    story.textContent = body.site
      ? `${body.name} is colored from ${body.site}${body.observedAt ? `, observed ${body.observedAt}` : ""}.`
      : `${body.name} is drawn from Natural Earth. No GRQA station sits within about 130 km.`;
    pick.innerHTML = `
      <strong>${body.name}</strong>
      <span>${body.kind}${body.country ? ` · ${body.country}` : ""}</span>
      <span>${body.score == null ? "No nearby GRQA chemistry" : `Pollution score ${body.score.toFixed(0)}`}</span>
      <span>${body.site ? `${body.site}${body.observedAt ? ` · ${body.observedAt}` : ""}` : "No station within about 130 km"}</span>
      <span>Dissolved oxygen ${body.do != null ? `${body.do.toFixed(2)} mg/L` : "—"} · nitrate ${body.no3 != null ? `${body.no3.toFixed(2)} mg/L` : "—"}</span>
      <span>BOD ${body.bod != null ? `${body.bod.toFixed(2)} mg/L` : "—"} · pH ${body.ph != null ? body.ph.toFixed(2) : "—"}</span>
    `;
  }

  function renderList(cities, selectedId, medium = "air") {
    list.innerHTML = "";
    const ranked = medium === "water"
      ? [...cities].sort((a, b) => (b.waterScore ?? -1) - (a.waterScore ?? -1))
      : cities;
    ranked.forEach((city, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.city = city.id;
      button.classList.toggle("active", city.id === selectedId);
      const score = medium === "water"
        ? (city.waterScore == null ? "—" : city.waterScore.toFixed(0))
        : city.breath.toFixed(0);
      button.innerHTML = `<span class="n">${medium === "water" ? i + 1 : city.breathRank}</span><span>${city.name}</span><span class="score">${score}</span>`;
      button.addEventListener("click", () => onCity(city.id));
      list.appendChild(button);
    });
    const activeCity = list.querySelector("button.active");
    if (activeCity) list.scrollLeft = activeCity.offsetLeft - (list.clientWidth - activeCity.offsetWidth) / 2;
  }

  let constellationCatalog = null;
  let spaceObjects = [];
  let openConstellation = null;

  document.querySelector("#constellation-back").addEventListener("click", () => {
    openConstellation = null;
    onConstellationClear?.();
    renderConstellationDetail();
  });
  document.querySelector("#constellation-search").addEventListener("input", () => {
    renderConstellationDetail();
  });
  document.querySelector("#constellation-members").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-norad]");
    if (button) onConstellationMember?.(Number(button.dataset.norad));
  });

  function memberStatus(record, object) {
    if (!record) return object.kind;
    if (object.kind === "inactive") return "retired, still in orbit";
    if (record.pastLife) return "past design life";
    if (record.retireOn) return `due ${record.retireOn}`;
    return "design life unknown";
  }

  function renderConstellationDetail() {
    const detail = document.querySelector("#constellation-detail");
    const list = document.querySelector("#space-constellations");
    const retireTitle = document.querySelector("#space-retire-note")?.previousElementSibling;
    if (!openConstellation || !constellationCatalog) {
      detail.hidden = true;
      list.hidden = false;
      return;
    }
    const row = constellationCatalog.constellations.find((item) => item.id === openConstellation);
    if (!row) {
      detail.hidden = true;
      list.hidden = false;
      return;
    }
    list.hidden = true;
    detail.hidden = false;
    const query = document.querySelector("#constellation-search").value.trim().toLowerCase();
    const live = liveMembers(constellationCatalog, spaceObjects, row.id)
      .filter((object) => !query || object.name.toLowerCase().includes(query) || String(object.norad).includes(query));
    const decayed = (row.decayedMembers || [])
      .filter((item) => !query || item.name.toLowerCase().includes(query) || String(item.norad).includes(query));
    document.querySelector("#constellation-summary").innerHTML = `
      <strong>${row.name}</strong>
      <span>${row.operator}${row.designLife != null ? ` · design life ${row.designLife} years` : ""}</span>
      <span>${row.tracked.toLocaleString()} still in orbit · ${row.active.toLocaleString()} commissioned · ${row.inactive.toLocaleString()} retired still up</span>
      <span>${row.pastLife.toLocaleString()} past design life · ${row.dueSoon.toLocaleString()} due by 2028 · ${row.decayed.toLocaleString()} already decayed</span>
      <span>${row.note}</span>
      <span>${live.length.toLocaleString()} live matches · ${decayed.length.toLocaleString()} decayed matches</span>
    `;
    const liveHtml = live.map((object) => {
      const record = constellationCatalog.byNorad[object.norad];
      return `<button type="button" data-norad="${object.norad}"><strong>${object.name}</strong><span>NORAD ${object.norad}${record?.launch ? ` · launched ${record.launch}` : ""}${record?.ageYears != null ? ` · ${record.ageYears} yr` : ""} · ${memberStatus(record, object)}</span></button>`;
    }).join("");
    const decayedHtml = decayed.map((item) => (
      `<div class="decayed"><strong>${item.name}</strong><span>NORAD ${item.norad}${item.launch ? ` · launched ${item.launch}` : ""} · decayed ${item.decay}</span></div>`
    )).join("");
    document.querySelector("#constellation-members").innerHTML = `
      <p class="rail-title">Still in orbit</p>
      ${liveHtml || "<span>No live satellites match.</span>"}
      <p class="rail-title">Already decayed</p>
      ${decayedHtml || "<span>No decayed satellites match.</span>"}
    `;
  }

  function renderSpace(census, catalog = constellationCatalog, objects = spaceObjects) {
    constellationCatalog = catalog;
    spaceObjects = objects;
    constellationCatalog = catalog;
    const live = census.live;
    document.querySelector("#space-total").textContent = census.trackedNow.toLocaleString();
    document.querySelector("#space-note").textContent = `${census.cataloged.toLocaleString()} objects cataloged since 1957`;
    document.querySelector("#count-active").textContent = live.active.toLocaleString();
    document.querySelector("#count-inactive").textContent = live.inactive.toLocaleString();
    document.querySelector("#count-rocket").textContent = live.rocket.toLocaleString();
    document.querySelector("#count-debris").textContent = live.debris.toLocaleString();
    document.querySelector("#space-census").innerHTML = `
      <div><dt>Commissioned, all time</dt><dd>${census.commissioned.toLocaleString()}</dd></div>
      <div><dt>Decommissioned payloads</dt><dd>${census.decommissioned.toLocaleString()}</dd></div>
      <div><dt>Debris cataloged</dt><dd>${census.debrisCataloged.toLocaleString()}</dd></div>
      <div><dt>Already decayed</dt><dd>${census.decayed.toLocaleString()}</dd></div>
    `;
    const constellations = catalog?.constellations ?? [];
    document.querySelector("#space-constellations").innerHTML = constellations.map((row) => `
      <button type="button" data-constellation="${row.id}">
        <strong>${row.name}</strong>
        <span>${row.tracked.toLocaleString()} up · ${row.active.toLocaleString()} commissioned · ${row.inactive.toLocaleString()} retired still in orbit</span>
        <span>${row.pastLife.toLocaleString()} past design life · ${row.dueSoon.toLocaleString()} due by 2028 · ${row.decayed.toLocaleString()} already decayed</span>
        <span>${row.note}</span>
      </button>
    `).join("");
    document.querySelectorAll("#space-constellations button").forEach((button) => {
      button.addEventListener("click", () => {
        openConstellation = button.dataset.constellation;
        document.querySelector("#constellation-search").value = "";
        onConstellation?.(openConstellation);
        renderConstellationDetail();
      });
    });
    renderConstellationDetail();
    const counts = catalog?.retirementCounts;
    document.querySelector("#space-retire-note").textContent = counts
      ? `${counts.pastLife.toLocaleString()} commissioned satellites are past design life. ${counts.dueSoon.toLocaleString()} more reach it by 2028. ${counts.retiredStillUp.toLocaleString()} already retired satellites are still in orbit.`
      : "Design-life estimates, not operator orders.";
    const seen = new Map();
    const named = [];
    for (const row of catalog?.retirements ?? []) {
      const key = row.constellation;
      const used = seen.get(key) || 0;
      if (used >= 2) continue;
      seen.set(key, used + 1);
      named.push(row);
      if (named.length >= 12) break;
    }
    document.querySelector("#space-retirements").innerHTML = named.map((row) => `
      <div>
        <strong>${row.name}</strong>
        <span>${row.constellation} · ${row.status}${row.ageYears != null ? ` · ${row.ageYears} years old` : ""}</span>
      </div>
    `).join("");
  }

  function renderSpacePick(object, objects = []) {
    const pick = document.querySelector("#space-pick");
    if (!object) {
      pick.textContent = "Click a satellite, rocket body, or debris fragment to inspect its model.";
      return;
    }
    const last = object.last || {};
    const height = last.height != null ? `${Math.round(last.height).toLocaleString()} km` : "unknown";
    const speed = last.speed != null ? `${last.speed.toFixed(2)} km/s` : "unknown";
    const heading = last.heading || "unknown";
    const reentry = reentryThreat(object, last.height);
    const nearest = nearestNeighbor(object, objects);
    const collision = collisionThreat(nearest);
    const record = constellationRecord(constellationCatalog, object);
    const moving = object.kind === "debris" || object.kind === "rocket"
      ? "This leftover hardware is moving"
      : "This spacecraft is moving";
    pick.innerHTML = `
      <strong>${object.name}</strong>
      <span>${KIND_LABEL[object.kind]} · ${modelLabel(object)} · NORAD ${object.norad}${object.owner ? ` · ${object.owner}` : ""}</span>
      <span>${retirementText(record)}</span>
      ${record?.purpose ? `<span>${record.purpose}${record.detail ? ` · ${record.detail}` : ""}${record.operator ? ` · ${record.operator}` : ""}</span>` : ""}
      <span>${wasteSummary(object)}</span>
      <span>${object.rcs ? `Radar size ${object.rcs.toFixed(2)} m²` : "Radar size unknown"}</span>
      <span>${moving} · height ${height}</span>
      <span>Speed ${speed} · heading ${heading}</span>
      <span>Reentry: ${reentry.text}</span>
      <span>Collision: ${collision.text}</span>
    `;
  }

  function renderCity(city, cities, sources, load, mode, medium = "air", extra = {}) {
    cityName.textContent = `${city.name}, ${city.country}`;
      const downwind = downwindOf(city, cities);
      const path = downwindPath(city, cities);
      const forecastEl = document.querySelector("#forecast");
      const downwindEl = document.querySelector("#downwind-path");

    if (medium === "water") {
      forecastEl.hidden = true;
      downwindEl.hidden = true;
      pmValue.textContent = city.waterScore == null ? "—" : city.waterScore.toFixed(0);
      bandEl.textContent = waterBand(city.waterScore);
      breathRank.textContent = city.water?.site
        ? `${city.water.site}${city.water.observedAt ? ` · ${city.water.observedAt.slice(0, 4)}` : ""}`
        : "No GRQA site";
      aqiRank.textContent = city.water?.do != null ? `${city.water.do.toFixed(1)} mg/L` : "—";
      wind.textContent = extra.flow != null ? `${extra.flow.toFixed(1)} m³/s` : "—";
      document.querySelector(".story-compare div:nth-child(1) span").textContent = "Nearest site";
      document.querySelector(".story-compare div:nth-child(2) span").textContent = "Dissolved oxygen";
      document.querySelector(".story-compare div:nth-child(3) span").textContent = "River flow";
      stats.innerHTML = `
        <div><dt>Water bodies</dt><dd>${extra.bodyCount ?? 0}</dd></div>
        <div><dt>Nitrate</dt><dd>${city.water?.no3 != null ? `${city.water.no3.toFixed(2)} mg/L` : "—"}</dd></div>
        <div><dt>Inorganic nitrogen</dt><dd>${city.water?.din != null ? `${city.water.din.toFixed(2)} mg/L` : "—"}</dd></div>
        <div><dt>BOD</dt><dd>${city.water?.bod != null ? `${city.water.bod.toFixed(2)} mg/L` : "—"}</dd></div>
        <div><dt>COD</dt><dd>${city.water?.cod != null ? `${city.water.cod.toFixed(2)} mg/L` : "—"}</dd></div>
        <div><dt>pH</dt><dd>${city.water?.ph != null ? city.water.ph.toFixed(2) : "—"}</dd></div>
        ${extra.pick ? `<div><dt>Selected</dt><dd>${extra.pick}</dd></div>` : ""}
      `;
      story.textContent = mode === "world"
        ? `${city.name} water is drawn from nearby GRQA river chemistry. Open the city to see the water-body fractals.`
        : `${city.name} water bodies are drawn as fractals. Click a river, lake, or coast to inspect it.`;
    } else {
      pmValue.textContent = city.breath.toFixed(0);
      bandEl.textContent = `${band(city.breath)} trapped air`;
      breathRank.textContent = `#${city.breathRank}`;
      aqiRank.textContent = `#${city.aqiRank}`;
      wind.textContent = `${city.windKmh.toFixed(1)} km/h ${city.windFrom}`;
      document.querySelector(".story-compare div:nth-child(1) span").textContent = "Breath rank";
      document.querySelector(".story-compare div:nth-child(2) span").textContent = "AQI rank";
      document.querySelector(".story-compare div:nth-child(3) span").textContent = "Wind";
      const range = city.pm25Range
        ? `${city.pm25.toFixed(0)} µg/m³ (${city.pm25Range[0].toFixed(0)}–${city.pm25Range[1].toFixed(0)})`
        : `${city.pm25.toFixed(1)} µg/m³`;
      stats.innerHTML = `
        <div><dt>PM2.5</dt><dd>${range}</dd></div>
        <div><dt>US AQI</dt><dd>${city.aqi ?? "—"}</dd></div>
        <div><dt>Downwind</dt><dd>${path.length ? path.map((row) => row.city.name).join(", ") : "open air"}</dd></div>
        <div><dt>CAMS in 24 h</dt><dd>${city.forecast?.laterPm25 != null ? `${city.forecast.laterPm25.toFixed(0)} µg/m³` : "—"}</dd></div>
        ${mode === "lab" ? `<div><dt>H3 zones</dt><dd>${extra.zoneCount ?? 0}</dd></div>` : ""}
        ${mode === "lab" ? `<div><dt>Real buildings</dt><dd>${extra.buildingCount ? extra.buildingCount.toLocaleString() : "not mapped"}</dd></div>` : ""}
        ${mode === "lab" ? `<div><dt>Traffic roads</dt><dd>${extra.roadCount ?? 0}</dd></div>` : ""}
        ${mode === "lab" ? `<div><dt>Industry sites</dt><dd>${extra.industryCount ?? 0}</dd></div>` : ""}
        ${mode === "lab" ? `<div><dt>Fires within 80 km</dt><dd>${extra.fireCount ?? 0}</dd></div>` : ""}
        ${extra.pick ? `<div><dt>Selected zone</dt><dd>${extra.pick}</dd></div>` : ""}
        ${mode === "lab" ? `<div><dt>Haze in the bowl</dt><dd>${load.toFixed(1)}</dd></div>` : ""}
      `;
      const active = Object.entries(sources).filter(([, on]) => on).map(([name]) => name);
      downwindEl.hidden = false;
      downwindEl.textContent = downwindText(city, cities);
      const hours = city.forecast?.hours ?? [];
      forecastEl.hidden = hours.length === 0;
      const peak = Math.max(...hours.map((hour) => hour.pm25), 1);
      forecastEl.innerHTML = hours.map((hour) => `<i title="${hour.time} · ${hour.pm25.toFixed(0)}" style="height:${Math.max(6, (hour.pm25 / peak) * 42)}px"></i>`).join("");
      if (mode === "world") {
        const next = path[0]?.city;
        const tomorrow = city.forecast?.laterPm25 != null
          ? `The CAMS model expects ${city.forecast.change < -4 ? "cleaner" : city.forecast.change > 4 ? "dirtier" : "similar"} air in 24 hours.`
          : "";
        story.textContent = next
          ? `${city.name} trapped air is ${city.breath.toFixed(0)}. Wind from ${city.windFrom} is carrying it toward ${next.name}. ${tomorrow}`
          : `${city.name} trapped air is ${city.breath.toFixed(0)}. ${tomorrow}`;
      } else if (city.windKmh < 4) {
        story.textContent = `${city.name} is stagnant: smoke from nearby ${nearby(active) || "sources"} sits in the bowl. ${forecastText(city)}`;
      } else {
        story.textContent = `Wind from ${city.windFrom} moves smoke from nearby ${nearby(active) || "sources"} across ${city.name}. ${forecastText(city)}`;
      }
    }

    labOnly.forEach((el) => {
      el.hidden = mode !== "lab" || medium !== "air";
    });
    worldBtn.hidden = mode !== "lab";
    openCityBtn.hidden = mode === "lab" || currentRoom !== "air";
    stats.classList.toggle("compact", mode !== "lab" && medium !== "water");
    if (mode === "lab") spaceRail.hidden = true;
    list.querySelectorAll("button").forEach((button) => {
      button.classList.toggle("active", button.dataset.city === city.id);
    });
  }

  return { renderList, renderCity, renderSpace, renderSpacePick, renderWorldWater, renderWaterList, renderWaterPick, renderOrbitStory, setStatus, setMedium, setRoom, renderConstellationDetail };
}
