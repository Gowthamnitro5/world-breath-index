"""Inputs at each station: CAMS model air (what the world sees today without a
monitor) plus ERA5 weather. Daily means by local date."""

import math

import numpy as np
import pandas as pd

from .http import DATA, open_meteo
from .windows import YEARS, windows

AIR_VARS = ["pm2_5", "pm10", "dust", "aerosol_optical_depth", "carbon_monoxide", "nitrogen_dioxide"]
WX_VARS = ["temperature_2m", "relative_humidity_2m", "wind_speed_10m", "precipitation", "surface_pressure"]
AIR_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
BATCH = 50


def as_list(payload):
    return payload if isinstance(payload, list) else [payload]


def coords_query(points):
    lats = ",".join(f"{p.lat:.4f}" for p in points)
    lons = ",".join(f"{p.lon:.4f}" for p in points)
    return f"latitude={lats}&longitude={lons}"


def hourly_to_daily(block, variables, sums=()):
    frame = pd.DataFrame({"time": block["hourly"]["time"], **{v: block["hourly"][v] for v in variables}})
    frame["date"] = frame.time.str[:10]
    frame[variables] = frame[variables].apply(pd.to_numeric, errors="coerce")
    frame = frame.drop(columns="time")
    agg = {v: ("sum" if v in sums else "mean") for v in variables}
    daily = frame.groupby("date").agg(agg)
    counts = frame.groupby("date")[variables[0]].count()
    return daily[counts >= 18].reset_index()


def fetch_window(points, start, end, base, variables, sums=()):
    weight = len(points) * max(1, math.ceil(len(variables) / 10))
    url = (
        f"{base}?{coords_query(points)}&start_date={start}&end_date={end}"
        f"&hourly={','.join(variables)}&timezone=auto"
    )
    out = []
    for point, block in zip(points, as_list(open_meteo(url, weight))):
        daily = hourly_to_daily(block, variables, sums)
        daily["station_id"] = point.station_id
        daily["elevation"] = block.get("elevation", np.nan)
        out.append(daily)
    return pd.concat(out)


def collect_features():
    stations = pd.read_csv(DATA / "raw" / "stations.csv")
    points = list(stations.itertuples())
    frames = []
    for start, end in (span for year in YEARS for span in windows(year)):
        for i in range(0, len(points), BATCH):
            chunk = points[i : i + BATCH]
            air = fetch_window(chunk, start, end, AIR_URL, AIR_VARS)
            wx = fetch_window(chunk, start, end, ARCHIVE_URL, WX_VARS, sums=("precipitation",))
            frames.append(air.drop(columns="elevation").merge(wx, on=["station_id", "date"]))
        print(f"features: window {start} done")
    frame = pd.concat(frames).merge(stations[["station_id", "lat", "lon"]], on="station_id")
    frame.to_csv(DATA / "raw" / "features.csv", index=False)
    print(f"features: {len(frame)} station-days")
    return frame
