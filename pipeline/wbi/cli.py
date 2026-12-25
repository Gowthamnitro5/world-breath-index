"""World Breath Index data pipeline.

    uv run python -m wbi.cli stations   # find PM2.5 stations (OpenAQ archive)
    uv run python -m wbi.cli truth      # station daily PM2.5
    uv run python -m wbi.cli features   # CAMS air + ERA5 weather at each station
    uv run python -m wbi.cli climate    # warming per city
    uv run python -m wbi.cli train      # blind-spot benchmark + final model
    uv run python -m wbi.cli live       # today's corrected readings -> public/derived/world.json
    uv run python -m wbi.cli rain       # India rainfall layer (IMD 0.25°, 1995-2024)
    uv run python -m wbi.cli all        # every step above

    uv run python -m wbi.cli rain-at Ramasagara [Karnataka]   # daily rain for a village
    uv run python -m wbi.cli rain-at 13.128 78.330            # ...or a coordinate
"""

import sys


def stations():
    from . import openaq

    openaq.discover()
    openaq.select()


def truth():
    from . import openaq

    openaq.collect_truth()


def features():
    from . import features as f

    f.collect_features()


def climate():
    from . import climate as c

    c.collect_climate()


def train():
    from . import model

    model.train()


def live():
    from . import live as l

    l.publish()


def rain():
    from . import rain as r

    r.collect_rain()


def rain_at(args):
    import re

    from . import rain as r

    try:
        points = [("point", float(args[0]), float(args[1]))]
    except (IndexError, ValueError):
        from .places import find_places

        matches = find_places(args[0], args[1] if len(args) > 1 else None)
        if matches.empty:
            print(f"No populated place called {args[0]!r} in GeoNames for India.")
            return 1
        print(matches.to_string(index=False))
        points = [(f"{m.asciiname}-{m.state}", m.lat, m.lon) for m in matches.itertuples()]
    out_dir = r.DATA / "derived" / "rain"
    out_dir.mkdir(parents=True, exist_ok=True)
    for label, lat, lon in points:
        series, (clat, clon) = r.series_at(lat, lon)
        series["year"] = [d.year for d in series.date]
        yearly = series.groupby("year").rain_mm.agg(
            total="sum", wet_days=lambda x: int((x >= r.WET_MM).sum()), heavy_days=lambda x: int((x >= r.HEAVY_MM).sum()))
        slug = re.sub(r"[^a-z0-9]+", "-", f"{label}-{lat:.3f}-{lon:.3f}".lower()).strip("-")
        series.to_csv(out_dir / f"{slug}.csv", index=False)
        normal = yearly.total.mean()
        latest = yearly.loc[r.LATEST]
        print(f"\n{label} ({lat:.3f}, {lon:.3f}) -> IMD cell {clat:.2f}, {clon:.2f}")
        print(f"  normal {r.YEARS[0]}-{r.YEARS[-1]}: {normal:.0f} mm/yr, {yearly.wet_days.mean():.0f} wet days")
        print(f"  {r.LATEST}: {latest.total:.0f} mm ({100 * (latest.total / normal - 1):+.0f}%), {latest.wet_days} wet days, {latest.heavy_days} heavy-rain days")
        print(f"  daily series: {out_dir / (slug + '.csv')}")
    return 0


STEPS = {"stations": stations, "truth": truth, "features": features, "climate": climate, "train": train, "live": live, "rain": rain}


def main(argv):
    if argv[:1] == ["rain-at"] and len(argv) > 1:
        return rain_at(argv[1:])
    names = list(STEPS) if argv == ["all"] else argv
    if not names or any(n not in STEPS for n in names):
        print(__doc__)
        return 1
    for name in names:
        print(f"== {name}")
        STEPS[name]()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
