"""Which days we sample.

Four 14-day windows, one per season, keep Open-Meteo requests at weight 1
per location (it charges per 14 days). Truth is every other day inside them.
"""

from datetime import date, timedelta

YEAR = 2024
# 2023 is held out entirely: the model trains on 2024 and is scored on 2023.
YEARS = (2024, 2023)
WINDOW_STARTS = [(1, 8), (4, 8), (7, 8), (10, 7)]
WINDOW_DAYS = 14
PROBE_DAY = date(YEAR, 7, 15)


def windows(year=YEAR):
    for month, day in WINDOW_STARTS:
        start = date(year, month, day)
        yield start, start + timedelta(days=WINDOW_DAYS - 1)


def truth_days(years=YEARS):
    return [start + timedelta(days=i) for year in years for start, _ in windows(year) for i in range(0, WINDOW_DAYS, 2)]
