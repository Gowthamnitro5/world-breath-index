"""India rainfall layer from IMD's 0.25° gridded daily rainfall (1901-present,
built by IMD from ~7,000 rain gauges).

Per cell: 30-year normals, the latest year against normal, and how often
heavy rain falls now versus 30 years ago. Plus a lookup for any place name
or coordinate in India: the daily rainfall series of its cell.

Gauge-level data (KSNDMC's gram-panchayat gauges, e.g. Ramasagara) is not
openly licensed; see docs/data-requests/KSNDMC.md.
"""

import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import numpy as np
import pandas as pd
from scipy.io import netcdf_file

from .http import CACHE, DATA, ROOT

IMD = CACHE / "imd"
YEARS = range(1995, 2025)
LATEST = YEARS[-1]
WET_MM = 2.5  # IMD rainy-day threshold
HEAVY_MM = 64.5  # IMD "heavy rain" threshold
MONSOON = (6, 7, 8, 9)


def year_path(year):
    return IMD / f"RF25_{year}.nc"


def download(year):
    path = year_path(year)
    if path.exists():
        return path
    IMD.mkdir(parents=True, exist_ok=True)
    subprocess.run(["bun", str(ROOT / "scripts" / "fetch-imd.js"), str(year), str(path)], check=True)
    return path


def load_year(year):
    """(days, lat, lon) rainfall in mm with NaN for no data, plus axes."""
    with netcdf_file(download(year), "r", mmap=False) as f:
        rain = f.variables["RAINFALL"][:].astype(np.float32)
        lat = f.variables["LATITUDE"][:].astype(float)
        lon = f.variables["LONGITUDE"][:].astype(float)
    rain[rain < 0] = np.nan
    days = [date(year, 1, 1) + timedelta(days=i) for i in range(rain.shape[0])]
    return rain, lat, lon, days


def summarize_year(year):
    rain, lat, lon, days = load_year(year)
    monsoon = np.array([d.month in MONSOON for d in days])
    with np.errstate(invalid="ignore"):
        return {
            "annual": np.nansum(rain, axis=0),
            "monsoon": np.nansum(rain[monsoon], axis=0),
            "wet_days": np.sum(rain >= WET_MM, axis=0),
            "heavy_days": np.sum(rain >= HEAVY_MM, axis=0),
            "valid": np.isfinite(rain).any(axis=0),
            "lat": lat,
            "lon": lon,
        }


def collect_rain():
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(download, YEARS))
    years = {y: summarize_year(y) for y in YEARS}
    lat, lon = years[LATEST]["lat"], years[LATEST]["lon"]
    valid = np.logical_and.reduce([years[y]["valid"] for y in YEARS])

    def stack(key, span):
        return np.stack([years[y][key] for y in span]).astype(float)

    first, last = YEARS[:10], YEARS[-10:]
    normal_annual = stack("annual", YEARS).mean(0)
    normal_monsoon = stack("monsoon", YEARS).mean(0)
    normal_wet = stack("wet_days", YEARS).mean(0)
    heavy_then = stack("heavy_days", first).mean(0)
    heavy_now = stack("heavy_days", last).mean(0)
    latest = years[LATEST]["annual"]
    cells = []
    for i, j in zip(*np.nonzero(valid)):
        normal = normal_annual[i, j]
        cells.append({
            "lat": round(float(lat[i]), 2),
            "lon": round(float(lon[j]), 2),
            "normalAnnualMm": round(float(normal)),
            "normalMonsoonMm": round(float(normal_monsoon[i, j])),
            "normalWetDays": round(float(normal_wet[i, j]), 1),
            f"annual{LATEST}Mm": round(float(latest[i, j])),
            f"anomaly{LATEST}Pct": round(float(100 * (latest[i, j] / normal - 1)), 1) if normal > 0 else None,
            "heavyDaysPerYearThen": round(float(heavy_then[i, j]), 2),
            "heavyDaysPerYearNow": round(float(heavy_now[i, j]), 2),
        })
    payload = {
        "source": "IMD 0.25° gridded daily rainfall (Pai et al.), imdpune.gov.in",
        "normalYears": [YEARS[0], YEARS[-1]],
        "heavyRain": {"thresholdMm": HEAVY_MM, "then": [first[0], first[-1]], "now": [last[0], last[-1]]},
        "cells": cells,
    }
    out = DATA / "derived" / "india_rain.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload))
    frame = pd.DataFrame(cells)
    print(f"rain: {len(cells)} cells; normal annual {frame.normalAnnualMm.median():.0f} mm (median); "
          f"heavy days/yr {frame.heavyDaysPerYearThen.mean():.2f} -> {frame.heavyDaysPerYearNow.mean():.2f}")
    return payload


def nearest_cell(lat0, lon0):
    _, lat, lon, _ = load_year(LATEST)
    return int(np.abs(lat - lat0).argmin()), int(np.abs(lon - lon0).argmin()), lat, lon


def series_at(lat0, lon0, years=YEARS):
    """Daily rainfall (mm) for the IMD cell containing a point."""
    i, j, lat, lon = nearest_cell(lat0, lon0)
    if abs(lat[i] - lat0) > 0.25 or abs(lon[j] - lon0) > 0.25:
        raise ValueError(f"{lat0}, {lon0} is outside IMD's India grid")
    frames = []
    for year in years:
        rain, _, _, days = load_year(year)
        frames.append(pd.DataFrame({"date": days, "rain_mm": rain[:, i, j]}))
    frame = pd.concat(frames)
    if frame.rain_mm.isna().all():
        raise ValueError(f"IMD has no land data at {lat0}, {lon0} (sea or border cell)")
    return frame, (float(lat[i]), float(lon[j]))
