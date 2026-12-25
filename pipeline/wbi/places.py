"""GeoNames (CC BY 4.0): place-name lookup for India, and how many people live
near a point anywhere on Earth.

Population near a point separates a city-centre monitor from a rural one,
which CAMS's ~40 km grid cannot see.
"""

import io
import zipfile

import numpy as np
import pandas as pd
from sklearn.neighbors import BallTree

from .http import CACHE, fetch_bytes

BASE = "https://download.geonames.org/export/dump/"
COLUMNS = [
    "geonameid", "name", "asciiname", "alternatenames", "lat", "lon", "feature_class", "feature_code",
    "country", "cc2", "admin1", "admin2", "admin3", "admin4", "population", "elevation", "dem", "timezone", "modified",
]
EARTH_KM = 6371.0
_cache = {}


def _table(name):
    if name not in _cache:
        body = fetch_bytes(BASE + name)
        with zipfile.ZipFile(io.BytesIO(body)) as zf:
            text = zf.read(name.replace(".zip", ".txt")).decode("utf-8")
        _cache[name] = pd.read_csv(io.StringIO(text), sep="\t", names=COLUMNS, dtype={"admin1": str, "admin2": str}, keep_default_na=False, quoting=3)
    return _cache[name]


def _admin1_names():
    if "admin1" not in _cache:
        text = fetch_bytes(BASE + "admin1CodesASCII.txt").decode("utf-8")
        rows = [line.split("\t") for line in text.splitlines() if line]
        _cache["admin1"] = {code: name for code, name, *_ in rows}
    return _cache["admin1"]


def find_places(query, state=None):
    """Populated places in India whose name matches `query` (case-insensitive,
    alternate spellings included)."""
    table = _table("IN.zip")
    table = table[table.feature_class == "P"]
    q = query.strip().lower()
    names = table.name.str.lower()
    alts = table.alternatenames.str.lower()
    hit = (names == q) | (table.asciiname.str.lower() == q) | alts.str.contains(rf"(?:^|,){q}(?:,|$)", regex=True)
    out = table[hit].copy()
    admin1 = _admin1_names()
    out["state"] = [admin1.get(f"IN.{code}", code) for code in out.admin1]
    if state:
        out = out[out.state.str.lower().str.contains(state.lower())]
    return out[["name", "asciiname", "state", "lat", "lon", "population", "feature_code"]].reset_index(drop=True)


def _cities_tree():
    if "tree" not in _cache:
        cities = _table("cities15000.zip")
        coords = np.radians(cities[["lat", "lon"]].to_numpy(float))
        pop = cities.population.to_numpy(float)
        big = pop >= 1_000_000
        _cache["tree"] = (BallTree(coords, metric="haversine"), pop, BallTree(coords[big], metric="haversine"))
    return _cache["tree"]


def population_features(lat, lon):
    """People in towns of 15k+ within 25 and 100 km, and km to the nearest
    city of 1M+."""
    tree, pop, big_tree = _cities_tree()
    points = np.radians(np.column_stack([lat, lon]).astype(float))
    near25 = tree.query_radius(points, r=25 / EARTH_KM)
    near100 = tree.query_radius(points, r=100 / EARTH_KM)
    dist, _ = big_tree.query(points, k=1)
    return pd.DataFrame({
        "log_pop_25km": np.log1p([pop[idx].sum() for idx in near25]),
        "log_pop_100km": np.log1p([pop[idx].sum() for idx in near100]),
        "km_to_megacity": dist[:, 0] * EARTH_KM,
    })
