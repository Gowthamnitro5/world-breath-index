"""Warming per city.

Observed: ERA5 reanalysis, 1979-83 vs 2020-24. ERA5 before the satellite era
(1979) is too unreliable in data-sparse places for a per-city number.
Ahead: CMIP6 HighResMIP models (a high-emission future), 2022-24 vs 2048-50.
Each model runs hot or cold at a given city, so only its own change is used,
never its raw temperature.

To stay inside the free Open-Meteo budget we sample the same four 14-day
seasonal windows every year. Changes are like-for-like; absolute annual
means are not claimed.
"""

import json

import numpy as np
import pandas as pd

from .features import as_list
from .http import DATA, ROOT, open_meteo
from .windows import windows

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
CLIMATE_URL = "https://climate-api.open-meteo.com/v1/climate"
MODELS = ["MRI_AGCM3_2_S", "MPI_ESM1_2_XR", "CMCC_CM2_VHR4"]
VARS = ["temperature_2m_mean", "temperature_2m_max"]
OBSERVED = {"then": range(1979, 1984), "now": range(2020, 2025)}
AHEAD = {"now": range(2022, 2025), "later": range(2048, 2051)}
# The same models over the observed period, to cross-check ERA5 city by city.
# Where reanalysis and models disagree by more than this, the observed number
# is flagged: usually a coarse grid cell over mountains or a coastline.
DISAGREE_C = 1.0


def load_cities():
    return json.loads((ROOT / "data" / "cities.json").read_text())


def coords(cities):
    return "latitude=" + ",".join(str(c["lat"]) for c in cities) + "&longitude=" + ",".join(str(c["lon"]) for c in cities)


def sample(cities, years, base, models=None):
    """Rows of (city, era-year, season, var[, model], value)."""
    rows = []
    for year in years:
        for season, (start, end) in enumerate(windows(year)):
            url = f"{base}?{coords(cities)}&start_date={start}&end_date={end}&daily={','.join(VARS)}"
            weight = len(cities) * (len(models) if models else 1)
            if models:
                url += "&models=" + ",".join(models)
            for city, block in zip(cities, as_list(open_meteo(url, weight))):
                for key, values in block["daily"].items():
                    if key == "time":
                        continue
                    var, model = _split(key)
                    clean = [v for v in values if v is not None]
                    if clean:
                        rows.append({"id": city["id"], "year": year, "season": season, "var": var, "model": model, "value": float(np.mean(clean))})
    return pd.DataFrame(rows)


def _split(key):
    for var in VARS:
        if key == var:
            return var, "era5"
        if key.startswith(var + "_"):
            return var, key[len(var) + 1 :]
    return key, "?"


def era_change(frame, eras, a, b):
    frame = frame.copy()
    frame["era"] = np.where(frame.year.isin(eras[a]), a, np.where(frame.year.isin(eras[b]), b, None))
    # Average within each season first so a missing day can't tilt the season mix.
    seasonal = frame.groupby(["id", "model", "var", "era", "season"]).value.mean().unstack("era")
    seasonal["delta"] = seasonal[b] - seasonal[a]
    seasonal = seasonal.dropna(subset=["delta"])
    return seasonal.reset_index()


def collect_climate():
    cities = load_cities()
    observed = sample(cities, [*OBSERVED["then"], *OBSERVED["now"]], ARCHIVE_URL)
    ahead = sample(cities, sorted({*AHEAD["now"], *AHEAD["later"], *OBSERVED["then"], *OBSERVED["now"]}), CLIMATE_URL, MODELS)

    obs = era_change(observed, OBSERVED, "then", "now")
    fut = era_change(ahead, AHEAD, "now", "later")
    hind = era_change(ahead, OBSERVED, "then", "now")

    out = []
    for city in cities:
        o = obs[obs.id == city["id"]]
        f = fut[fut.id == city["id"]]
        mean_o = o[o["var"] == "temperature_2m_mean"]
        mean_f = f[f["var"] == "temperature_2m_mean"]
        # Hottest season by today's observed mean.
        hot = mean_o.loc[mean_o["now"].idxmax(), "season"] if len(mean_o) else None
        max_o = o[(o["var"] == "temperature_2m_max") & (o.season == hot)]
        max_f = f[(f["var"] == "temperature_2m_max") & (f.season == hot)]
        per_model = mean_f.groupby("model").delta.mean()
        h = hind[(hind.id == city["id"]) & (hind["var"] == "temperature_2m_mean")]
        modelled = float(h.groupby("model").delta.mean().mean()) if len(h) else None
        observed = float(mean_o.delta.mean()) if len(mean_o) else None
        out.append({
            "id": city["id"],
            "warmedSince1980": round(observed, 2) if observed is not None else None,
            "modelledSince1980": round(modelled, 2) if modelled is not None else None,
            "observedDisputed": bool(observed is not None and modelled is not None and abs(observed - modelled) > DISAGREE_C),
            "warmingBy2050": round(float(per_model.mean()), 2) if len(per_model) else None,
            "warmingBy2050Range": [round(float(per_model.min()), 2), round(float(per_model.max()), 2)] if len(per_model) else None,
            "hotSeasonMaxNow": round(float(max_o["now"].mean()), 1) if len(max_o) else None,
            "hotSeasonMaxChangeSince1980": round(float(max_o.delta.mean()), 2) if len(max_o) else None,
            "hotSeasonMaxChangeBy2050": round(float(max_f.delta.mean()), 2) if len(max_f) else None,
            "models": int(per_model.size),
        })
    frame = pd.DataFrame(out)
    disputed = frame[frame.observedDisputed].id.tolist()
    print(f"climate: ERA5 and models disagree by >{DISAGREE_C} °C since 1980 at: {', '.join(disputed) or 'none'}")
    path = DATA / "derived" / "climate.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out, indent=1))
    print(frame.drop(columns=["warmingBy2050Range", "observedDisputed"]).describe().loc[["mean", "min", "max"]].round(2).to_string())
    return frame
