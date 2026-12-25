import "./style.css";
import { loadWorldReadings } from "./api.js";
import { createPhysics, resetPuffs, stepPhysics, cityLoad } from "./physics.js";
import { createScene } from "./scene.js";
import { createUi } from "./ui.js";

const canvas = document.querySelector("#scene");
const sources = { fire: true, industry: true, traffic: true };

// "2026-12-25T14:30" (city-local time from Open-Meteo) -> "25 Dec, 14:30"
function readableTime(stamp) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(stamp ?? "");
  if (!match) return stamp || "current hour";
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(match[2]) - 1];
  return `${Number(match[3])} ${month}, ${match[4]}`;
}

function cityIdFromUrl() {
  return new URLSearchParams(location.search).get("city");
}

async function boot() {
  const physics = await createPhysics();
  const view = createScene(canvas);
  let cities = [];
  let city = null;
  let mode = "world";

  const ui = createUi({
    onCity(id) {
      openCity(id);
    },
    onToggle(source, on) {
      sources[source] = on;
    },
    onShare: async () => {
      await navigator.clipboard.writeText(location.href);
      document.querySelector("#share").textContent = "Link copied";
      setTimeout(() => {
        document.querySelector("#share").textContent = "Copy city link";
      }, 1200);
    },
    onWorld() {
      mode = "world";
      resetPuffs(physics);
      view.showWorld();
      const url = new URL(location.href);
      url.searchParams.delete("city");
      history.replaceState({}, "", url);
    },
  });

  function openCity(id) {
    city = cities.find((item) => item.id === id) ?? city;
    if (!city) return;
    mode = "lab";
    const url = new URL(location.href);
    url.searchParams.set("city", city.id);
    history.replaceState({}, "", url);
    resetPuffs(physics);
    view.showLab(city);
    ui.renderList(cities, city.id);
  }

  canvas.addEventListener("click", (event) => {
    const id = view.pickCity(event);
    if (id) openCity(id);
  });

  try {
    const readings = await loadWorldReadings();
    cities = readings.cities;
    view.setMarkers(cities);
    city = cities.find((item) => item.id === cityIdFromUrl()) ?? cities[0];
    ui.setStatus(readings.model
      ? `Blind-spot model · ${readings.model.stations} stations · ${readableTime(city.observedAt)} local`
      : `Raw Open-Meteo CAMS · ${readableTime(city.observedAt)} local`);
    ui.renderList(cities, city.id);
    if (cityIdFromUrl()) openCity(city.id);
  } catch (error) {
    ui.setStatus(error.message);
    throw error;
  }

  const clock = { last: performance.now() };
  function frame(now) {
    const dt = Math.min((now - clock.last) / 1000, 0.033);
    clock.last = now;
    let load = 0;
    if (mode === "lab" && city) {
      stepPhysics(physics, dt, city, sources);
      load = cityLoad(physics);
      view.syncPuffs(physics.puffs);
      view.setHaze(load, city.pm25);
    }
    view.controls.update();
    view.renderer.render(view.scene, view.camera);
    if (city) ui.renderCity(city, sources, load, mode);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot().catch((error) => {
  document.body.insertAdjacentHTML("beforeend", `<pre style="position:absolute;left:24px;bottom:48px;color:#e0a15a">${error.message}</pre>`);
});
