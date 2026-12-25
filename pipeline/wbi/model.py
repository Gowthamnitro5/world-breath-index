"""Blind-spot model and its benchmark.

Question: at a place with no monitor, what is the real daily PM2.5?
Today's answer is the raw CAMS model value. We learn a correction from
weather and model air, then test it the way CASP tests protein folding:
on stations the model never saw.

Two tests:
  unseen station  - hold out whole stations (5 folds)
  blind region    - hold out whole 10-degree blocks, so no nearby station
                    can leak in. This is the honest test of a blind spot.
"""

import json
import pickle

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import GroupKFold

from .http import DATA, ROOT

FEATURES = [
    "log_pm2_5", "log_pm10", "log_dust", "aerosol_optical_depth", "log_carbon_monoxide",
    "log_nitrogen_dioxide", "temperature_2m", "relative_humidity_2m", "wind_speed_10m",
    "log_precipitation", "surface_pressure", "elevation", "abs_lat", "month_sin", "month_cos",
]
# Tried 2026-12-25: GeoNames population within 25/100 km and distance to a 1M+
# city. Blind-region RMSE went 16.09 -> 16.41, so they're left out.
DERIVED = DATA / "derived"
TRAIN_YEAR = 2024
TESTS = {
    "unseen_station": "Unseen stations (2024, 5-fold, whole stations held out)",
    "blind_region": "Blind regions (2024, 5-fold, whole 10° blocks held out)",
    "unseen_year": "Unseen year (train 2024, score 2023)",
    "unseen_year_and_region": "Unseen year and region (train 2024 outside a block, score 2023 inside it)",
}


def add_features(frame):
    frame = frame.copy()
    for col in ["pm2_5", "pm10", "dust", "carbon_monoxide", "nitrogen_dioxide", "precipitation"]:
        frame[f"log_{col}"] = np.log1p(frame[col].clip(lower=0))
    frame["abs_lat"] = frame.lat.abs()
    month = pd.to_datetime(frame.date).dt.month
    # Flip seasons south of the equator so "winter" means winter.
    month = np.where(frame.lat < 0, (month + 5) % 12 + 1, month)
    frame["month_sin"] = np.sin(2 * np.pi * month / 12)
    frame["month_cos"] = np.cos(2 * np.pi * month / 12)
    return frame


def region(lat, lon):
    if lon < -30:
        return "North America" if lat > 15 else "Latin America"
    if lon > 60:
        return "South Asia" if lat < 36 and lon < 95 else "East & SE Asia / Oceania"
    if lat > 35:
        return "Europe"
    return "Africa & Middle East"


def load_dataset():
    truth = pd.read_csv(DATA / "raw" / "truth.csv")
    features = pd.read_csv(DATA / "raw" / "features.csv")
    frame = truth.merge(features, on=["station_id", "date"]).dropna(subset=["pm2_5", "temperature_2m"])
    frame = add_features(frame)
    frame["block"] = (frame.lat // 10).astype(int).astype(str) + ":" + (frame.lon // 10).astype(int).astype(str)
    frame["region"] = [region(a, b) for a, b in zip(frame.lat, frame.lon)]
    frame["year"] = frame.date.str[:4].astype(int)
    return frame.reset_index(drop=True)


def booster():
    return HistGradientBoostingRegressor(max_iter=400, learning_rate=0.05, max_leaf_nodes=31, min_samples_leaf=30, l2_regularization=1.0, random_state=0)


def splits(frame, test):
    """(train, test) index pairs for a named test."""
    train_year = frame.year == TRAIN_YEAR
    if test == "unseen_year":
        yield np.nonzero(train_year)[0], np.nonzero(~train_year)[0]
        return
    groups = frame.station_id if test == "unseen_station" else frame.block
    later = test == "unseen_year_and_region"
    for train, held in GroupKFold(n_splits=5).split(frame, groups=groups):
        held_groups = set(groups.iloc[held])
        in_held = groups.isin(held_groups).to_numpy()
        tr = np.nonzero(train_year.to_numpy() & ~in_held)[0]
        te = np.nonzero(in_held & (~train_year.to_numpy() if later else train_year.to_numpy()))[0]
        if len(te):
            yield tr, te


def cross_predict(frame, test):
    """Out-of-fold predictions (log space) for: linear bias fix, boosted model.
    Rows never predicted (outside the test) are NaN."""
    y = np.log1p(frame.pm25_obs.to_numpy())
    linear = np.full(len(frame), np.nan)
    boosted = np.full(len(frame), np.nan)
    for train, test_idx in splits(frame, test):
        lin = LinearRegression().fit(frame.loc[train, ["log_pm2_5"]], y[train])
        linear[test_idx] = lin.predict(frame.loc[test_idx, ["log_pm2_5"]])
        model = booster().fit(frame.loc[train, FEATURES], y[train])
        boosted[test_idx] = model.predict(frame.loc[test_idx, FEATURES])
    return linear, boosted


def scores(obs, pred):
    err = pred - obs
    ss_res = float(np.sum(err ** 2))
    ss_tot = float(np.sum((obs - obs.mean()) ** 2))
    return {
        "rmse": round(float(np.sqrt(np.mean(err ** 2))), 2),
        "mae": round(float(np.mean(np.abs(err))), 2),
        "bias": round(float(np.mean(err)), 2),
        "r2": round(1 - ss_res / ss_tot, 3) if ss_tot else None,
        "within_50pct": round(float(np.mean(np.abs(err) <= 0.5 * obs)), 3),
    }


def train():
    frame = load_dataset()
    obs_all = frame.pm25_obs.to_numpy()
    cams_all = frame.pm2_5.to_numpy()
    has_later = (frame.year != TRAIN_YEAR).any()
    tests = [t for t in TESTS if has_later or not t.startswith("unseen_year")]

    report = {
        "rows": len(frame),
        "stations": int(frame.station_id.nunique()),
        "blocks": int(frame.block.nunique()),
        "years": sorted(int(y) for y in frame.year.unique()),
        "regions": frame.groupby("region").station_id.nunique().to_dict(),
        "tests": {},
    }
    blind_resid = None
    for name in tests:
        linear_all, boosted_all = cross_predict(frame, name)
        scored = np.isfinite(boosted_all)
        obs, cams, linear, boosted = obs_all[scored], cams_all[scored], linear_all[scored], boosted_all[scored]
        sub = frame[scored].reset_index(drop=True)
        result = {
            "rows": int(scored.sum()),
            "raw_cams": scores(obs, cams),
            "linear_bias_fix": scores(obs, np.expm1(linear)),
            "blind_spot_model": scores(obs, np.expm1(boosted)),
            "by_region": {},
        }
        for reg, idx in sub.groupby("region").groups.items():
            idx = np.asarray(list(idx))
            result["by_region"][reg] = {
                "stations": int(sub.loc[idx, "station_id"].nunique()),
                "raw_cams_rmse": scores(obs[idx], cams[idx])["rmse"],
                "model_rmse": scores(obs[idx], np.expm1(boosted[idx]))["rmse"],
            }
        report["tests"][name] = result
        if name == "blind_region":
            blind_resid = np.log1p(obs) - boosted

    # Uncertainty band from honest (blind-region) errors, in log space.
    q10, q90 = np.quantile(blind_resid, [0.1, 0.9])
    report["interval_log"] = {"q10": round(float(q10), 3), "q90": round(float(q90), 3)}

    final = booster().fit(frame[FEATURES], np.log1p(frame.pm25_obs))
    DERIVED.mkdir(parents=True, exist_ok=True)
    with open(DERIVED / "model.pkl", "wb") as fh:
        pickle.dump({"model": final, "features": FEATURES, "interval_log": report["interval_log"]}, fh)
    (DERIVED / "benchmark.json").write_text(json.dumps(report, indent=1))
    write_report(report)
    print(json.dumps({k: {m: v[m]["rmse"] for m in ("raw_cams", "linear_bias_fix", "blind_spot_model")} for k, v in report["tests"].items()}, indent=1))
    return report


def write_report(r):
    lines = [
        "# Blind-Spot Benchmark",
        "",
        "Can we tell the real PM2.5 at a place with no air monitor?",
        "",
        f"Data: {r['rows']:,} station-days from {r['stations']} OpenAQ stations in {r['blocks']} ten-degree blocks, {', '.join(map(str, r['years']))} (four two-week seasonal windows a year).",
        "Truth is the station's daily mean PM2.5. Inputs are CAMS model air and ERA5 weather at the station, never the station itself.",
        "",
        "Regenerate with `uv run python -m wbi.cli train` in `pipeline/`.",
        "",
    ]
    for key, test in r["tests"].items():
        lines += [f"## {TESTS[key]}", "", f"{test['rows']:,} station-days scored.", "", "| Method | RMSE µg/m³ | MAE | Bias | R² | Within ±50% |", "| --- | --- | --- | --- | --- | --- |"]
        for label, m in [("Raw CAMS (today's default)", "raw_cams"), ("Linear bias fix", "linear_bias_fix"), ("Blind-spot model", "blind_spot_model")]:
            s = test[m]
            lines.append(f"| {label} | {s['rmse']} | {s['mae']} | {s['bias']} | {s['r2']} | {s['within_50pct']:.0%} |")
        lines += ["", "| Region | Stations | Raw CAMS RMSE | Model RMSE |", "| --- | --- | --- | --- |"]
        for reg, s in sorted(test["by_region"].items()):
            lines.append(f"| {reg} | {s['stations']} | {s['raw_cams_rmse']} | {s['model_rmse']} |")
        lines.append("")
    lines += [
        "## Limits",
        "",
        "- OpenAQ mixes reference monitors and low-cost sensors; the archive does not flag which is which.",
        "- Four two-week seasonal windows a year. Rare events (fires, dust storms) are under-sampled.",
        "- Tried and dropped: population near the station (GeoNames). It made blind-region RMSE worse (16.09 → 16.41).",
        "- Regions with few stations (Africa, Latin America) are exactly where the score matters most and is least certain.",
    ]
    (ROOT / "docs" / "BLINDSPOT_BENCHMARK.md").write_text("\n".join(lines) + "\n")
