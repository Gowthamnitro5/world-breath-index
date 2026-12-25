import { band } from "./score.js";

export function createUi({ onCity, onToggle, onShare, onWorld }) {
  const list = document.querySelector("#city-list");
  const cityName = document.querySelector("#city-name");
  const pmValue = document.querySelector("#pm-value");
  const stats = document.querySelector("#stats");
  const story = document.querySelector("#story");
  const share = document.querySelector("#share");
  const worldBtn = document.querySelector("#world");
  const status = document.querySelector("#status");
  const labOnly = document.querySelectorAll("[data-lab]");

  share.addEventListener("click", onShare);
  worldBtn.addEventListener("click", onWorld);
  document.querySelectorAll(".toggles button").forEach((button) => {
    button.addEventListener("click", () => {
      button.classList.toggle("on");
      onToggle(button.dataset.source, button.classList.contains("on"));
    });
  });

  function setStatus(text) {
    status.textContent = text;
  }

  function renderList(cities, selectedId) {
    list.innerHTML = "";
    cities.forEach((city, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.city = city.id;
      button.classList.toggle("active", city.id === selectedId);
      button.innerHTML = `<span>${i + 1}. ${city.name}</span><span>${city.breath.toFixed(0)}</span>`;
      button.addEventListener("click", () => onCity(city.id));
      list.appendChild(button);
    });
  }

  function signed(value) {
    return `${value >= 0 ? "+" : ""}${value.toFixed(1)}`;
  }

  function airRows(city) {
    if (!city.pm25Range) {
      return `<dt>PM2.5 (CAMS)</dt><dd>${city.pm25.toFixed(1)} µg/m³</dd>`;
    }
    const [lo, hi] = city.pm25Range;
    return `
      <dt>PM2.5, corrected</dt><dd>${city.pm25.toFixed(0)} µg/m³ <small>(${lo.toFixed(0)}–${hi.toFixed(0)})</small></dd>
      <dt>PM2.5, raw CAMS</dt><dd>${city.pm25Cams24h.toFixed(0)} µg/m³</dd>
    `;
  }

  function climateRows(climate) {
    if (!climate || climate.warmedSince1980 == null) return "";
    const ahead = climate.warmingBy2050 == null ? "" : `
      <dt>More by 2050</dt><dd>${signed(climate.warmingBy2050)} °C</dd>`;
    const hot = climate.hotSeasonMaxNow == null ? "" : `
      <dt>Hot-season highs</dt><dd>${climate.hotSeasonMaxNow.toFixed(0)} °C, ${signed(climate.hotSeasonMaxChangeSince1980)} since 1980</dd>`;
    // Reanalysis and climate models disagree here; show both, trust neither.
    const disputed = climate.observedDisputed
      ? ` <small title="ERA5 reanalysis and climate models disagree by over 1 °C here">(models: ${signed(climate.modelledSince1980)})</small>`
      : "";
    return `
      <dt>Warmed since 1980</dt><dd>${signed(climate.warmedSince1980)} °C${disputed}</dd>${ahead}${hot}
    `;
  }

  function rainRows(rain) {
    if (!rain) return "";
    const latestKey = Object.keys(rain).find((key) => /^annual\d{4}Mm$/.test(key));
    const year = latestKey?.slice(6, 10);
    const anomaly = rain[`anomaly${year}Pct`];
    return `
      <dt>Rain, 30-yr normal</dt><dd>${rain.normalAnnualMm} mm/yr</dd>
      ${year ? `<dt>Rain in ${year}</dt><dd>${rain[latestKey]} mm <small>(${anomaly >= 0 ? "+" : ""}${anomaly}%)</small></dd>` : ""}
      <dt title="Days with 64.5 mm or more, 1995–2004 vs 2015–2024 (IMD)">Heavy-rain days, then → now</dt><dd>${rain.heavyDaysPerYearThen.toFixed(1)} → ${rain.heavyDaysPerYearNow.toFixed(1)} /yr</dd>
    `;
  }

  function renderCity(city, sources, load, mode) {
    cityName.textContent = `${city.name}, ${city.country}`;
    pmValue.textContent = city.breath.toFixed(0);
    stats.innerHTML = `
      <dt>Breath Index</dt><dd>${band(city.breath)}</dd>
      ${airRows(city)}
      <dt>US AQI</dt><dd>${city.aqi}</dd>
      <dt>Wind</dt><dd>${city.windKmh.toFixed(1)} km/h from ${city.windFrom}</dd>
      ${climateRows(city.climate)}
      ${rainRows(city.rain)}
      <dt>Haze in the bowl</dt><dd>${load.toFixed(1)}</dd>
    `;
    const stagnant = city.windKmh < 4;
    const active = Object.entries(sources).filter(([, on]) => on).map(([name]) => name);
    story.textContent = mode === "world"
      ? `${city.name} ranks by trapped air, not AQI alone. Open the lab to watch the smoke.`
      : stagnant
        ? `${city.name} is stagnant. Local ${active.join(" + ") || "sources"} sit in the bowl instead of leaving.`
        : `Wind from ${city.windFrom} is moving ${active.join(" + ") || "no"} smoke across ${city.name}.`;
    labOnly.forEach((el) => {
      el.hidden = mode !== "lab";
    });
    worldBtn.hidden = mode !== "lab";
  }

  return { renderList, renderCity, setStatus };
}
