# World Breath Index

World Breath Index answers one hard question: **at a place with no air
monitor, what is the real PM2.5?** It learns a correction to the global CAMS
model from OpenAQ ground stations, proves it on regions it never saw, and
ranks 40 cities by trapped air, beside how much each has warmed since ~1980 and will warm by 2050.

Why this problem, and what it's worth: [STRATEGY.md](STRATEGY.md).
The scorecard: [BLINDSPOT_BENCHMARK.md](BLINDSPOT_BENCHMARK.md).

## How it fits together

```
OpenAQ archive ──► truth.csv ─┐
(station PM2.5)               ├─► model.py ──► benchmark.json + model.pkl
Open-Meteo CAMS + ERA5 ──► features.csv ┘                │
                                                         ▼
Open-Meteo today (40 cities) ──────────────────────► live.py ──► public/derived/world.json ──► app
ERA5 1980s/2020s + CMIP6 2050 ──► climate.json ─────────┤
IMD 0.25° rain 1995–2024 ──► india_rain.json ───────────┘
GeoNames (India places) ──► rain-at <village> ──► daily rain series per village
```

## Pipeline (`pipeline/`, Python via uv)

```bash
cd pipeline
uv run python -m wbi.cli all        # or one step: stations, truth, features, climate, train, live
```

| Step | Does | Output |
| --- | --- | --- |
| `stations` | Probes every OpenAQ archive location (no key) for PM2.5; keeps earlier picks and adds new 2° cells, rarest regions first, max 4 per cell, 800 total | `data/raw/stations.csv` |
| `truth` | Station daily mean PM2.5 on 28 days a year in 2024 and 2023 (every other day in four seasonal windows) | `data/raw/truth.csv` |
| `features` | CAMS air (PM2.5, PM10, dust, AOD, CO, NO₂) and ERA5 weather at each station | `data/raw/features.csv` |
| `climate` | Warming per city: ERA5 1979–83 → 2020–24, cross-checked against three CMIP6 models over the same years (flagged if they disagree by >1 °C); models 2022–24 → 2048–50 | `data/derived/climate.json` |
| `train` | Benchmark (unseen stations, blind regions, unseen year 2023, both) and final model | `data/derived/benchmark.json`, `model.pkl`, `docs/BLINDSPOT_BENCHMARK.md` |
| `live` | Today's corrected PM2.5 and range for the 40 cities, plus warming and rainfall | `public/derived/world.json` |
| `rain` | IMD 0.25° daily rainfall, 1995–2024: normals, 2024 anomaly, heavy-rain days then vs now, for ~5,000 cells | `data/derived/india_rain.json` |
| `rain-at <place> [state]` or `rain-at <lat> <lon>` | Daily rainfall series for any Indian village (GeoNames lookup) or point | `data/derived/rain/<place>.csv` |

Every HTTP response is cached in `data/cache/`, so steps resume and re-runs
are free. Open-Meteo calls are throttled to the free limits (per minute, hour
and day); spending is logged in `data/cache/open-meteo-spend.jsonl` so
separate runs share the daily allowance and wait instead of being refused.

## Score

```
stagnation = clamp((12 - windKmh) / 12, 0, 1)
breath     = pm25 * (1 + 0.9 * stagnation)
```

`pm25` is the blind-spot model's corrected value. The range shown (10th–90th
percentile) comes from blind-region test errors.

| Band | Breath Index |
| --- | --- |
| Clear | below 20 |
| Moderate | 20 to 45 |
| Stressed | 45 to 90 |
| Unhealthy | 90 to 150 |
| Severe | 150 and above |

## App

```bash
bun install
bun run dev
```

Open `http://127.0.0.1:5173/`. Add `?city=delhi` to open a city lab directly.
If `public/derived/world.json` is missing, the app falls back to raw CAMS.

## Limits

- Not an official AQI, not source apportionment, not a health advisory.
- OpenAQ mixes reference monitors and low-cost sensors.
- Warming uses four seasonal windows per year, not full years; changes are
  like-for-like. CMIP6 HighResMIP runs follow a high-emission path.
- Open-Meteo's free API is non-commercial. See STRATEGY.md before charging.
- OpenAQ's archive has only ~24 South Asian PM2.5 stations in 2024 (India's
  CPCB network is mostly absent). See `docs/data-requests/CPCB.md`.
- IMD's grid is built from a gauge network that changes over time, so long
  trends partly reflect the network. Latest-year values are IMD's first
  release. Gauge-level data (e.g. KSNDMC gram panchayats) needs a data
  request: `docs/data-requests/KSNDMC.md`.
