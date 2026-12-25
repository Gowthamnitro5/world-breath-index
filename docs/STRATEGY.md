# World Breath Index — Strategy

## The problem we picked

Most people on Earth breathe air nobody measures. Ground monitors cluster in
rich cities; most of India, Africa and Latin America has none. What fills the
gap today is CAMS, a global model that is coarse (~40 km) and often far off at
street level.

**Our question:** at a place with no monitor, what is the real PM2.5?

It is shaped like AlphaFold's problem on purpose:

| AlphaFold | World Breath Index |
| --- | --- |
| Sequence → structure | Model air + weather → real ground PM2.5 |
| Protein Data Bank (known answers) | OpenAQ station archive (known answers) |
| CASP (blind test on unseen proteins) | Blind-region test: whole 10° blocks held out |
| Unlocks drug discovery | Unlocks exposure, health and climate products where no monitor exists |

The score lives in [BLINDSPOT_BENCHMARK.md](BLINDSPOT_BENCHMARK.md). If the
model doesn't beat raw CAMS on held-out regions, we haven't solved anything,
and the benchmark will say so.

The warming layer (ERA5 observed since ~1980, CMIP6 projected to 2050)
sits beside it: hotter, stiller air traps more smoke, and it's the same cities.

## Feasibility — high for v1, hard for "solved"

- **Done in this repo:** data collation (OpenAQ archive, Open-Meteo air,
  weather, climate), a cached and resumable pipeline, a benchmarked model, a
  live app.
- **Cost:** zero. Every source is free and needs no key. Open-Meteo's free
  limit (10k weighted calls/day) is the real constraint, so the pipeline
  samples four seasonal windows.
- **Hard parts ahead:** truth is thinnest exactly where it matters (Africa,
  Latin America); OpenAQ mixes reference monitors with low-cost sensors;
  one year of data under-samples fires and dust storms.
- **Tried and dropped:** population near the station (GeoNames) made the
  blind-region score worse. Recorded in the benchmark.
- **Next data that should move the score most:** India's CPCB stations (the
  archive has ~24 South Asian stations; CPCB runs ~500+), satellite aerosol
  (MODIS / Sentinel-5P, needs a free NASA Earthdata login), road density.
- **Rain layer:** IMD's 0.25° grid gives every Indian village a daily series
  back to 1901 today. Gauge-level data (KSNDMC's ~6,000 gram-panchayat gauges)
  is behind a data request, drafted in `data-requests/KSNDMC.md`. For Alt
  Carbon, rainfall drives rock-weathering rates, so this layer may matter
  commercially more than the air index.

## Portfolio value — strong

- A real, named scientific problem with an honest benchmark, not a dashboard.
- End to end: collation → modelling → evaluation → shipped 3D product.
- The blind-region test shows judgement: it's the test that's easy to skip and
  that most air-quality ML papers get wrong (spatial leakage).
- Climate-relevant, which matches Alt Carbon's world.

## Commercial potential — real, but not in selling the data

We don't sell crunched data; we sell what it unlocks:

1. **Exposure for places without monitors** — insurers, health programmes,
   real-estate and site-selection teams.
2. **Corporate climate and health disclosure** — air exposure of a company's
   sites and workforce, beside heat risk from the warming layer.
3. **City and NGO dashboards** — a monitor-free baseline before buying sensors.

**Licence check before charging:** Open-Meteo's free API is non-commercial.
A paid product needs their commercial plan or a switch to raw CAMS / ERA5 from
Copernicus (free, commercial use allowed). OpenAQ data licences vary by
provider.

## What "success" looks like

1. Blind-region RMSE clearly below raw CAMS, in every region with data.
2. The improvement holds on a year the model never trained on.
3. Someone outside the team uses the corrected map to make a decision.
