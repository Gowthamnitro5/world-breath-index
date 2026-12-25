"""Today's corrected readings for the 40 cities -> public/derived/world.json.

The app reads this file. Run it daily (cron, CI) to keep the index fresh.
"""

import json
import pickle
from datetime import datetime, timezone

import numpy as np
import pandas as pd

from .climate import load_cities
from .features import AIR_URL, AIR_VARS, WX_VARS, as_list
from .http import DATA, ROOT, _get, open_meteo_budget
from .model import add_features

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
DIRS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"]


def get_json(url, weight):
    # Live data must be fresh, so it skips the cache but still pays the budget.
    open_meteo_budget.take(weight)
    status, body = _get(url)
    if status != 200:
        raise RuntimeError(f"Open-Meteo {status}: {url}")
    return as_list(json.loads(body))


def last_24h(block, variables, sums=()):
    hourly = pd.DataFrame({"time": block["hourly"]["time"], **{v: block["hourly"][v] for v in variables}})
    now = block["current"]["time"]
    window = hourly[hourly.time <= now].tail(24)
    return {v: (window[v].sum() if v in sums else window[v].mean()) for v in variables}


def load_rain_lookup():
    """Nearest IMD cell (within half a cell) for a point, if the rain layer exists."""
    path = DATA / "derived" / "india_rain.json"
    if not path.exists():
        return lambda lat, lon: None
    cells = json.loads(path.read_text())["cells"]
    grid = np.array([[c["lat"], c["lon"]] for c in cells])

    def lookup(lat, lon):
        d = np.abs(grid - [lat, lon]).max(axis=1)
        i = int(d.argmin())
        return cells[i] if d[i] <= 0.125 + 1e-9 else None

    return lookup


def breath_index(pm25, wind_kmh):
    stagnation = min(1.0, max(0.0, (12 - wind_kmh) / 12))
    return pm25 * (1 + 0.9 * stagnation)


def publish():
    cities = load_cities()
    lats = ",".join(str(c["lat"]) for c in cities)
    lons = ",".join(str(c["lon"]) for c in cities)
    base = f"latitude={lats}&longitude={lons}&past_days=1&forecast_days=1&timezone=auto"
    air = get_json(f"{AIR_URL}?{base}&hourly={','.join(AIR_VARS)}&current=pm2_5,us_aqi", len(cities))
    wx = get_json(f"{FORECAST_URL}?{base}&hourly={','.join(WX_VARS)}&current=wind_speed_10m,wind_direction_10m", len(cities))

    with open(DATA / "derived" / "model.pkl", "rb") as fh:
        bundle = pickle.load(fh)
    climate_path = DATA / "derived" / "climate.json"
    climate = {row["id"]: row for row in json.loads(climate_path.read_text())} if climate_path.exists() else {}
    benchmark = json.loads((DATA / "derived" / "benchmark.json").read_text())
    rain_at = load_rain_lookup()

    rows = []
    for city, a, w in zip(cities, air, wx):
        rows.append({
            **city,
            **last_24h(a, AIR_VARS),
            **last_24h(w, WX_VARS, sums=("precipitation",)),
            "elevation": w.get("elevation", np.nan),
            "date": a["current"]["time"][:10],
            "observedAt": a["current"]["time"],
            "camsNow": a["current"]["pm2_5"],
            "aqi": a["current"]["us_aqi"],
            "windKmh": w["current"]["wind_speed_10m"],
            "windDeg": w["current"]["wind_direction_10m"],
        })
    frame = add_features(pd.DataFrame(rows))
    log_pred = bundle["model"].predict(frame[bundle["features"]])
    q = bundle["interval_log"]

    out = []
    for row, lp in zip(frame.to_dict("records"), log_pred):
        pm25 = float(np.expm1(lp))
        out.append({
            "id": row["id"], "name": row["name"], "country": row["country"],
            "lat": row["lat"], "lon": row["lon"],
            "pm25": round(pm25, 1),
            "pm25Range": [round(float(np.expm1(lp + q["q10"])), 1), round(float(np.expm1(lp + q["q90"])), 1)],
            "pm25Cams24h": round(float(row["pm2_5"]), 1),
            "pm25CamsNow": row["camsNow"],
            "aqi": row["aqi"],
            "windKmh": row["windKmh"],
            "windFrom": DIRS[round((row["windDeg"] % 360) / 22.5) % 16],
            "breath": round(breath_index(pm25, row["windKmh"]), 1),
            "observedAt": row["observedAt"],
            "climate": climate.get(row["id"]),
            "rain": rain_at(row["lat"], row["lon"]),
        })
    out.sort(key=lambda c: c["breath"], reverse=True)

    blind = benchmark["tests"]["blind_region"]
    payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="minutes"),
        "model": {
            "stations": benchmark["stations"],
            "blindRegionRmse": blind["blind_spot_model"]["rmse"],
            "rawCamsRmse": blind["raw_cams"]["rmse"],
        },
        "cities": out,
    }
    path = ROOT / "public" / "derived" / "world.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=1))
    print(f"live: wrote {len(out)} cities; worst {out[0]['name']} {out[0]['breath']}")
