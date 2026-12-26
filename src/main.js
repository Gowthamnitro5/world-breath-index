import "./style.css";
import { loadWorldReadings } from "./api.js";
import { loadCityZones } from "./h3zones.js";
import { createPhysics, resetPuffs, seedPuffs, stepPhysics, cityLoad } from "./physics.js";
import { withRanks } from "./rank.js";
import { createOrbitInspect } from "./inspect.js";
import { createScene } from "./scene.js";
import { loadConstellations } from "./constellations.js";
import { loadSpaceCatalog, motionDetails } from "./space.js";
import { createUi } from "./ui.js";
import { fractalBodies, loadRiverFlow, loadWaterBodies, loadWaterQuality } from "./water.js";
import { loadWorldWater, rankedWaterBodies } from "./worldWater.js";
import { loadCityBuildings } from "./cityBuildings.js";
import { loadAirForecast } from "./forecast.js";
import { loadCityFires, loadCitySources, sourcePointsFromMap } from "./sources.js";
import { downwindPath } from "./rank.js";

const canvas = document.querySelector("#scene");
const sources = { fire: true, industry: true, traffic: true };
const spaceFilters = { active: true, inactive: true, rocket: true, debris: true, unknown: false };

function readableTime(stamp) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(stamp ?? "");
  if (!match) return stamp || "current hour";
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(match[2]) - 1];
  return `${Number(match[3])} ${month}, ${match[4]}`;
}

function cityIdFromUrl() {
  return new URLSearchParams(location.search).get("city");
}

function attachWater(cities, quality) {
  return cities.map((city) => {
    const water = quality.cities?.[city.id] ?? null;
    return { ...city, water, waterScore: water?.score ?? null };
  });
}

async function boot() {
  const physics = await createPhysics();
  const view = createScene(canvas);
  const inspect = createOrbitInspect(document.querySelector("#orbit-inspect"));
  let cities = [];
  let city = null;
  let spaceObjects = [];
  let mode = "world";
  let medium = "air";
  let room = "air";
  let worldWater = { bodies: [], counts: { bodies: 0, rivers: 0, lakes: 0, measured: 0 } };
  let cityBuildings = { cities: {} };
  let cityFires = { cities: {} };
  let mappedSources = { roads: [], industry: [], fires: [] };
  let puffSources = [];
  let waterRank = [];
  let selectedBody = null;
  let waterBodies = {};
  let zones = [];
  let fractals = [];
  let flow = null;
  let pickLabel = "";
  let constellations = null;

  const ui = createUi({
    onCity(id) {
      openCity(id);
    },
    onOpenCity() {
      if (city) openCity(city.id);
    },
    onWaterBody(id) {
      selectedBody = worldWater.bodies.find((body) => body.id === id) ?? null;
      ui.renderWaterList(waterRank, selectedBody?.id);
      ui.renderWaterPick(selectedBody);
    },
    onRoom(next) {
      room = next;
      medium = next === "water" ? "water" : "air";
      ui.setRoom(room);
      view.setRoom(room);
      if (mode === "lab" && city) openCity(city.id);
      else if (room === "water") {
        ui.renderWaterList(waterRank, selectedBody?.id);
        ui.renderWaterPick(selectedBody);
      } else if (room === "orbit") {
        ui.renderSpacePick(null);
        ui.renderOrbitStory(spaceObjects.length);
      } else if (city) {
        ui.renderList(cities, city.id, medium);
        ui.renderCity(city, cities, sources, 0, mode, medium, extra());
      }
    },
    onToggle(source, on) {
      sources[source] = on;
    },
    onSpaceFilter(kind, on) {
      spaceFilters[kind] = on;
      view.setSpaceFilters(spaceFilters);
    },
    onConstellation(id) {
      const norads = spaceObjects
        .filter((object) => constellations.byNorad?.[object.norad]?.constellation === id)
        .map((object) => object.norad);
      view.setConstellationFilter(norads);
    },
    onConstellationClear() {
      view.setConstellationFilter(null);
      view.showSpaceSelection(null);
      inspect.show(null);
      ui.renderSpacePick(null);
    },
    onConstellationMember(norad) {
      const object = spaceObjects.find((item) => item.norad === norad);
      if (!object) return;
      const motion = motionDetails(object, new Date());
      if (motion) object.last = motion;
      view.showSpaceSelection(object);
      ui.renderSpacePick(object, spaceObjects);
      inspect.show(object);
    },
    onMedium(next) {
      medium = next;
      ui.setMedium(medium);
    },
    onShare: async () => {
      const url = new URL(location.href);
      if (city) url.searchParams.set("city", city.id);
      url.searchParams.delete("lab");
      await navigator.clipboard.writeText(url.toString());
      document.querySelector("#share").textContent = "Copied";
      setTimeout(() => {
        document.querySelector("#share").textContent = "Copy link";
      }, 1200);
    },
    onWorld() {
      mode = "world";
      resetPuffs(physics);
      view.showWorld();
      view.setRoom(room);
      ui.setRoom(room);
      const url = new URL(location.href);
      url.searchParams.delete("lab");
      if (city) url.searchParams.set("city", city.id);
      history.replaceState({}, "", url);
      if (city) ui.renderCity(city, cities, sources, 0, mode, medium, extra());
    },
  });

  function extra() {
    return {
      zoneCount: zones.length,
      buildingCount: cityBuildings.cities?.[city?.id]?.count ?? 0,
      roadCount: mappedSources.roads.length,
      industryCount: mappedSources.industry.length,
      fireCount: mappedSources.fires.length,
      bodyCount: fractals.length,
      flow,
      pick: pickLabel,
    };
  }

  function selectCity(id) {
    city = cities.find((item) => item.id === id) ?? city;
    if (!city) return;
    mode = "world";
    room = "air";
    medium = "air";
    resetPuffs(physics);
    view.showWorld();
    view.setRoom("air");
    ui.setRoom("air");
    view.setDownwindPath(city, downwindPath(city, cities));
    const url = new URL(location.href);
    url.searchParams.set("city", city.id);
    url.searchParams.delete("lab");
    history.replaceState({}, "", url);
    ui.renderList(cities, city.id, "air");
    ui.renderCity(city, cities, sources, 0, mode, medium, extra());
  }

  async function openCity(id) {
    city = cities.find((item) => item.id === id) ?? city;
    if (!city) return;
    mode = "lab";
    pickLabel = "";
    inspect.show(null);
    const url = new URL(location.href);
    url.searchParams.set("city", city.id);
    url.searchParams.set("lab", "1");
    history.replaceState({}, "", url);
    resetPuffs(physics);
    view.showLab(city, medium);
    ui.renderList(cities, city.id, medium);
    const buildings = cityBuildings.cities?.[city.id]?.buildings ?? [];
    view.setCityBuildings(city, buildings);
    view.setDownwindPath(city, downwindPath(city, cities));

    if (medium === "air") {
      try {
        mappedSources = await loadCitySources(city, cityFires.cities?.[city.id] ?? []);
        view.setAirSources(city, mappedSources);
        puffSources = sourcePointsFromMap(city, sources, mappedSources).map((point) => {
          const x = (point.lon - city.lon) * 118;
          const z = -(point.lat - city.lat) * 118;
          return { ...point, x, z };
        });
      } catch (error) {
        ui.setStatus(error.message);
      }
      seedPuffs(physics, city, sources, puffSources);
      try {
        zones = await loadCityZones(city);
        view.setAirZones(city, zones);
      } catch (error) {
        ui.setStatus(error.message);
      }
    } else {
      fractals = fractalBodies(city, waterBodies[city.id]?.bodies ?? []);
      view.setWaterFractals(fractals, city.waterScore);
      flow = await loadRiverFlow(city);
    }
    ui.renderCity(city, cities, sources, 0, mode, medium, extra());
  }

  canvas.addEventListener("click", (event) => {
    if (mode === "lab") {
      const zone = view.pickHex(event);
      if (zone) {
        pickLabel = `PM2.5 ${zone.pm25.toFixed(1)}`;
        ui.renderCity(city, cities, sources, 0, mode, medium, extra());
        return;
      }
      const body = view.pickWater(event);
      if (body) {
        pickLabel = `${body.name} · ${body.kind}`;
        ui.renderCity(city, cities, sources, 0, mode, medium, extra());
      }
      return;
    }
    if (room === "water") {
      const body = view.pickWorldWater(event);
      if (body) {
        selectedBody = body;
        ui.renderWaterPick(body);
        ui.renderWaterList(waterRank, body.id);
      }
      return;
    }
    const id = view.pickCity(event);
    if (id) {
      openCity(id);
      return;
    }
    if (room !== "orbit") return;
    const object = view.pickSpace(event);
    if (object) {
      const motion = motionDetails(object, new Date());
      if (motion) object.last = motion;
      view.showSpaceSelection(object);
      ui.renderSpacePick(object, spaceObjects);
      inspect.show(object);
    }
  });

  try {
    const [readingsResult, spaceResult, bodiesResult, qualityResult, constellationResult, worldWaterResult, buildingResult] = await Promise.allSettled([
      loadWorldReadings(),
      loadSpaceCatalog(),
      loadWaterBodies(),
      loadWaterQuality(),
      loadConstellations(),
      loadWorldWater(),
      loadCityBuildings(),
    ]);
    if (readingsResult.status !== "fulfilled") throw readingsResult.reason;
    const readings = readingsResult.value;
    const space = spaceResult.status === "fulfilled"
      ? spaceResult.value
      : { census: { live: { active: 0, inactive: 0, rocket: 0, debris: 0 }, trackedNow: 0, cataloged: 0, commissioned: 0, decommissioned: 0, debrisCataloged: 0, decayed: 0 }, objects: [] };
    const bodies = bodiesResult.status === "fulfilled" ? bodiesResult.value : {};
    const quality = qualityResult.status === "fulfilled" ? qualityResult.value : { cities: {} };
    const constellationCatalog = constellationResult.status === "fulfilled" ? constellationResult.value : { constellations: [] };
    const worldWaterCatalog = worldWaterResult.status === "fulfilled"
      ? worldWaterResult.value
      : { bodies: [], counts: { bodies: 0, rivers: 0, lakes: 0, measured: 0 } };
    const buildingCatalog = buildingResult.status === "fulfilled" ? buildingResult.value : { cities: {} };
    worldWater = worldWaterCatalog;
    cityBuildings = buildingCatalog;
    waterRank = rankedWaterBodies(worldWater.bodies ?? []);
    view.setWorldWater(worldWater.bodies ?? []);
    ui.renderWorldWater(worldWater);
    ui.renderWaterList(waterRank);
    ui.setRoom(room);
    view.setRoom(room);
    waterBodies = bodies;
    cities = attachWater(withRanks(readings.cities), quality);
    try {
      cities = attachWater(withRanks(await loadAirForecast(cities)), quality);
    } catch (error) {
      ui.setStatus(error.message);
    }
    cityFires = await loadCityFires();
    view.setDownwindPath(cities[0], downwindPath(cities[0], cities));
    view.setMarkers(cities);
    spaceObjects = space.objects;
    view.setSpaceCatalog(spaceObjects);
    constellations = constellationCatalog;
    ui.renderSpace(space.census, constellations, spaceObjects);
    city = cities.find((item) => item.id === cityIdFromUrl()) ?? cities[0];
    ui.setStatus(readings.model
      ? `Corrected against ${readings.model.stations} stations · ${readableTime(city.observedAt)} local`
      : `Open-Meteo CAMS · ${readableTime(city.observedAt)} local`);
    ui.renderList(cities, city.id, medium);
    ui.renderCity(city, cities, sources, 0, mode, medium, extra());
    view.setDownwindPath(city, downwindPath(city, cities));
    if (cityIdFromUrl() && new URLSearchParams(location.search).get("lab") === "1") openCity(city.id);
    else if (cityIdFromUrl()) selectCity(city.id);
  } catch (error) {
    ui.setStatus(error.message);
    throw error;
  }

  const clock = { last: performance.now() };
  let lastUi = 0;
  let lastOrbit = 0;
  function frame(now) {
    const dt = Math.min((now - clock.last) / 1000, 0.033);
    clock.last = now;
    let load = 0;
    if (mode === "lab" && city && medium === "air") {
      stepPhysics(physics, dt, city, sources, puffSources);
      load = cityLoad(physics);
      view.syncPuffs(physics.puffs);
      view.setHaze(load, city.pm25);
      if (now - lastUi > 250) {
        ui.renderCity(city, cities, sources, load, mode, medium, extra());
        lastUi = now;
      }
    } else if (mode !== "lab" && now - lastOrbit > 400) {
      view.updateSpace(new Date());
      lastOrbit = now;
    }
    view.controls.update();
    view.renderer.render(view.scene, view.camera);
    inspect.frame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot().catch((error) => {
  document.body.insertAdjacentHTML("beforeend", `<p style="position:absolute;left:28px;bottom:40px;color:#e2b56a">${error.message}</p>`);
});
