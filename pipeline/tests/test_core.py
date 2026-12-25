import numpy as np
import pandas as pd

from wbi import openaq
from wbi.climate import _split, era_change
from wbi.live import breath_index
from wbi.model import add_features, region, scores
from wbi.windows import truth_days, windows


def test_windows_are_two_weeks_and_truth_is_every_other_day():
    spans = list(windows(2024))
    assert len(spans) == 4
    assert all((end - start).days == 13 for start, end in spans)
    assert len(truth_days([2024])) == 28
    assert len(truth_days()) == 56


def test_breath_index_matches_app_formula():
    # src/score.js: pm25 * (1 + 0.9 * clamp((12 - wind) / 12, 0, 1))
    assert breath_index(100, 0) == 190
    assert breath_index(100, 12) == 100
    assert breath_index(100, 30) == 100
    assert abs(breath_index(100, 6) - 145) < 1e-9


def test_southern_hemisphere_months_are_flipped():
    frame = pd.DataFrame({
        "date": ["2024-01-15", "2024-07-15"], "lat": [-33.9, 51.5],
        **{c: [1.0, 1.0] for c in ["pm2_5", "pm10", "dust", "carbon_monoxide", "nitrogen_dioxide", "precipitation"]},
    })
    out = add_features(frame)
    # Sydney in January and London in July are both mid-summer.
    assert np.allclose(out.month_sin, out.month_sin.iloc[0])
    assert np.allclose(out.month_cos, out.month_cos.iloc[0])


def test_regions():
    assert region(28.6, 77.2) == "South Asia"
    assert region(51.5, -0.1) == "Europe"
    assert region(40.7, -74.0) == "North America"
    assert region(-23.5, -46.6) == "Latin America"
    assert region(6.5, 3.4) == "Africa & Middle East"
    assert region(35.7, 139.7) == "East & SE Asia / Oceania"


def test_scores():
    s = scores(np.array([10.0, 20.0]), np.array([12.0, 18.0]))
    assert s["rmse"] == 2.0 and s["bias"] == 0.0 and s["within_50pct"] == 1.0


def test_climate_key_split():
    assert _split("temperature_2m_mean") == ("temperature_2m_mean", "era5")
    assert _split("temperature_2m_max_MRI_AGCM3_2_S") == ("temperature_2m_max", "MRI_AGCM3_2_S")


def test_era_change_is_per_season_like_for_like():
    rows = []
    for year, base in [(1955, 20.0), (2023, 21.0)]:
        for season in range(4):
            # Season 3 is missing a day's worth of rows in the later era: still compared within season.
            for _ in range(1 if (year == 2023 and season == 3) else 3):
                rows.append({"id": "x", "year": year, "season": season, "var": "t", "model": "era5", "value": base + season})
    out = era_change(pd.DataFrame(rows), {"then": [1955], "now": [2023]}, "then", "now")
    assert np.allclose(out.delta, 1.0)


def test_select_caps_dense_cells(tmp_path, monkeypatch):
    monkeypatch.setattr(openaq, "RAW", tmp_path)
    dense = [{"station_id": i, "name": "", "lat": 40.1, "lon": -74.1} for i in range(10)]
    lone = [{"station_id": 100, "name": "", "lat": 28.6, "lon": 77.2}]
    pd.DataFrame(dense + lone).to_csv(tmp_path / "stations_all.csv", index=False)
    chosen = openaq.select(n=50, per_cell=4)
    assert len(chosen) == 5
    assert 100 in set(chosen.station_id)


def test_splits_never_leak():
    from wbi.model import splits

    rng = np.random.default_rng(0)
    n = 400
    frame = pd.DataFrame({
        "station_id": rng.integers(0, 40, n),
        "year": rng.choice([2023, 2024], n),
    })
    frame["block"] = (frame.station_id % 8).astype(str)
    for test in ["unseen_station", "blind_region", "unseen_year", "unseen_year_and_region"]:
        for train, held in splits(frame, test):
            tr, te = frame.iloc[train], frame.iloc[held]
            assert (tr.year == 2024).all()
            assert not set(train) & set(held)
            if test == "unseen_station":
                assert not set(tr.station_id) & set(te.station_id)
            if test in ("blind_region", "unseen_year_and_region"):
                assert not set(tr.block) & set(te.block)
            if test.startswith("unseen_year"):
                assert (te.year == 2023).all()
            else:
                assert (te.year == 2024).all()


def test_rain_year_summary_handles_missing_and_thresholds(tmp_path, monkeypatch):
    from scipy.io import netcdf_file

    from wbi import rain

    days = 366  # 2024
    grid = np.zeros((days, 2, 2), dtype=np.float32)
    grid[:, 1, 1] = -999.0  # sea cell
    grid[0, 0, 0] = 70.0  # heavy (>= 64.5)
    grid[1, 0, 0] = 3.0  # wet (>= 2.5)
    grid[2, 0, 0] = 2.0  # dry
    grid[200, 0, 0] = 100.0  # July: monsoon
    path = tmp_path / "RF25_2024.nc"
    with netcdf_file(path, "w") as f:
        f.createDimension("TIME", days)
        f.createDimension("LATITUDE", 2)
        f.createDimension("LONGITUDE", 2)
        f.createVariable("LATITUDE", "f4", ("LATITUDE",))[:] = [12.0, 12.25]
        f.createVariable("LONGITUDE", "f4", ("LONGITUDE",))[:] = [77.0, 77.25]
        f.createVariable("RAINFALL", "f4", ("TIME", "LATITUDE", "LONGITUDE"))[:] = grid
    monkeypatch.setattr(rain, "download", lambda year: path)

    s = rain.summarize_year(2024)
    assert s["annual"][0, 0] == 175.0
    assert s["monsoon"][0, 0] == 100.0
    assert s["wet_days"][0, 0] == 3
    assert s["heavy_days"][0, 0] == 2
    assert not s["valid"][1, 1] and s["valid"][0, 0]

    series, cell = rain.series_at(12.01, 77.02, years=[2024])
    assert cell == (12.0, 77.0) and series.rain_mm.sum() == 175.0
