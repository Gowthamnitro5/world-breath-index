# Blind-Spot Benchmark

Can we tell the real PM2.5 at a place with no air monitor?

Data: 13,506 station-days from 592 OpenAQ stations in 98 ten-degree blocks, 2024 (four two-week seasonal windows a year).
Truth is the station's daily mean PM2.5. Inputs are CAMS model air and ERA5 weather at the station, never the station itself.

Regenerate with `uv run python -m wbi.cli train` in `pipeline/`.

## Unseen stations (2024, 5-fold, whole stations held out)

13,506 station-days scored.

| Method | RMSE µg/m³ | MAE | Bias | R² | Within ±50% |
| --- | --- | --- | --- | --- | --- |
| Raw CAMS (today's default) | 17.5 | 6.41 | -2.13 | 0.343 | 57% |
| Linear bias fix | 19.1 | 6.43 | -3.07 | 0.218 | 58% |
| Blind-spot model | 16.19 | 5.15 | -1.88 | 0.437 | 70% |

| Region | Stations | Raw CAMS RMSE | Model RMSE |
| --- | --- | --- | --- |
| Africa & Middle East | 30 | 23.67 | 20.61 |
| East & SE Asia / Oceania | 84 | 15.76 | 13.88 |
| Europe | 155 | 19.89 | 19.68 |
| Latin America | 32 | 27.69 | 24.45 |
| North America | 278 | 6.76 | 5.54 |
| South Asia | 13 | 66.97 | 62.87 |

## Blind regions (2024, 5-fold, whole 10° blocks held out)

13,506 station-days scored.

| Method | RMSE µg/m³ | MAE | Bias | R² | Within ±50% |
| --- | --- | --- | --- | --- | --- |
| Raw CAMS (today's default) | 17.5 | 6.41 | -2.13 | 0.343 | 57% |
| Linear bias fix | 19.06 | 6.47 | -3.1 | 0.22 | 57% |
| Blind-spot model | 16.09 | 5.55 | -1.87 | 0.445 | 65% |

| Region | Stations | Raw CAMS RMSE | Model RMSE |
| --- | --- | --- | --- |
| Africa & Middle East | 30 | 23.67 | 24.21 |
| East & SE Asia / Oceania | 84 | 15.76 | 11.88 |
| Europe | 155 | 19.89 | 19.67 |
| Latin America | 32 | 27.69 | 25.74 |
| North America | 278 | 6.76 | 6.23 |
| South Asia | 13 | 66.97 | 58.53 |

## Limits

- OpenAQ mixes reference monitors and low-cost sensors; the archive does not flag which is which.
- Four two-week seasonal windows a year. Rare events (fires, dust storms) are under-sampled.
- Tried and dropped: population near the station (GeoNames). It made blind-region RMSE worse (16.09 → 16.41).
- Regions with few stations (Africa, Latin America) are exactly where the score matters most and is least certain.
