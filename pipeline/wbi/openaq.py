"""Ground truth: PM2.5 station readings from the public OpenAQ S3 archive.

No API key is needed. The archive is laid out as
records/csv.gz/locationid=<id>/year=<yyyy>/month=<mm>/location-<id>-<yyyymmdd>.csv.gz
and each row carries the station's coordinates.
"""

import csv
import gzip
import io
import random
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from urllib.parse import quote

import pandas as pd

from .http import DATA, fetch_bytes, uncached_text
from .windows import PROBE_DAY, truth_days

BASE = "https://openaq-data-archive.s3.amazonaws.com"
RAW = DATA / "raw"


def day_url(location_id, day: date):
    return (
        f"{BASE}/records/csv.gz/locationid={location_id}/year={day:%Y}/month={day:%m}/"
        f"location-{location_id}-{day:%Y%m%d}.csv.gz"
    )


def read_day(location_id, day):
    body = fetch_bytes(day_url(location_id, day))
    if not body:
        return []
    text = gzip.decompress(body).decode("utf-8", errors="replace")
    return [row for row in csv.DictReader(io.StringIO(text)) if row.get("parameter") == "pm25"]


def list_location_ids():
    path = RAW / "openaq_location_ids.txt"
    if path.exists():
        return [int(x) for x in path.read_text().split()]
    ids, token = [], None
    while True:
        url = f"{BASE}/?list-type=2&prefix=records/csv.gz/&delimiter=/&max-keys=1000"
        if token:
            url += "&continuation-token=" + quote(token, safe="")
        page = uncached_text(url)
        ids += [int(m) for m in re.findall(r"locationid=(\d+)/", page)]
        match = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", page)
        if not match:
            break
        token = match.group(1)
    RAW.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(map(str, sorted(set(ids)))))
    return sorted(set(ids))


def discover(sample=4000, seed=7, sweep_below=3_000_000):
    """Probe locations on one day; keep those reporting PM2.5.

    Every ID below `sweep_below` is probed (a random sample of 4,000 found no
    South Asian stations at all). IDs above it had no 2024 PM2.5 in a sample
    of 600, so only the random sample covers them.
    """
    ids = list_location_ids()
    random.Random(seed).shuffle(ids)
    picked = sorted(set(ids[:sample]) | {i for i in ids if i < sweep_below})

    def probe(location_id):
        rows = read_day(location_id, PROBE_DAY)
        if len(rows) < 12:
            return None
        first = rows[0]
        return {
            "station_id": location_id,
            "name": first["location"],
            "lat": float(first["lat"]),
            "lon": float(first["lon"]),
        }

    with ThreadPoolExecutor(32) as pool:
        found = [s for s in pool.map(probe, picked) if s]
    frame = pd.DataFrame(found)
    frame.to_csv(RAW / "stations_all.csv", index=False)
    print(f"probed {len(picked)} of {len(ids)} locations, {len(frame)} report PM2.5")
    return frame


def select(n=800, cell_deg=2.0, per_cell=4, seed=7):
    """Spread stations out: round-robin across grid cells, at most `per_cell`
    each, so dense networks (US, Europe, China) don't swamp the rest.

    Stations already in stations.csv are kept (their data is downloaded);
    new ones fill the remaining slots, rarest regions first.
    """
    from .model import region

    frame = pd.read_csv(RAW / "stations_all.csv").sample(frac=1, random_state=seed)
    frame["cell"] = (frame.lat // cell_deg).astype(int).astype(str) + ":" + (frame.lon // cell_deg).astype(int).astype(str)
    frame["region"] = [region(a, b) for a, b in zip(frame.lat, frame.lon)]
    previous = pd.read_csv(RAW / "stations.csv").station_id if (RAW / "stations.csv").exists() else pd.Series(dtype=int)
    frame["kept"] = frame.station_id.isin(previous)
    frame = frame.sort_values("kept", ascending=False, kind="stable")
    frame["rank"] = frame.groupby("cell").cumcount()
    frame = frame[(frame["rank"] < per_cell) | frame.kept]
    frame["scarcity"] = frame.region.map(frame.region.value_counts())
    chosen = frame.sort_values(["kept", "rank", "scarcity", "cell"], ascending=[False, True, True, True]).head(n)
    print("selected by region:", chosen.region.value_counts().to_dict())
    chosen = chosen.drop(columns=["cell", "rank", "region", "kept", "scarcity"])
    chosen.to_csv(RAW / "stations.csv", index=False)
    print(f"selected {len(chosen)} stations across {frame.cell.nunique()} cells")
    return chosen


def collect_truth():
    stations = pd.read_csv(RAW / "stations.csv")
    days = truth_days()
    jobs = [(sid, day) for sid in stations.station_id for day in days]

    def daily(job):
        sid, day = job
        values = {}
        for row in read_day(sid, day):
            try:
                value = float(row["value"])
            except ValueError:
                continue
            if 0 <= value <= 1000:
                values.setdefault(row["datetime"][:10], []).append(value)
        key = day.isoformat()
        hours = values.get(key, [])
        # Archive files may cut a local day short; 16 hours still gives a fair mean.
        if len(hours) < 16:
            return None
        return {"station_id": sid, "date": key, "pm25_obs": sum(hours) / len(hours), "n_hours": len(hours)}

    with ThreadPoolExecutor(32) as pool:
        rows = [r for r in pool.map(daily, jobs) if r]
    frame = pd.DataFrame(rows)
    frame.to_csv(RAW / "truth.csv", index=False)
    print(f"truth: {len(frame)} station-days from {frame.station_id.nunique()} stations ({len(jobs)} requested)")
    return frame
