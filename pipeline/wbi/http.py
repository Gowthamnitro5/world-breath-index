"""Cached HTTP with an Open-Meteo call budget.

Every response is cached on disk, so re-running a step is free and a run that
stops halfway resumes where it left off.
"""

import hashlib
import http.client
import json
import threading
import time
import urllib.error
import urllib.request
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
CACHE = DATA / "cache"

# Open-Meteo free tier: 600 calls/min, 5,000/hour, 10,000/day. A call is
# weighted by locations, variables (per 10) and days (per 14). Stay under.
LIMITS = [(60, 550), (3600, 4800), (86400, 9500)]
LEDGER = CACHE / "open-meteo-spend.jsonl"


class Budget:
    """Sliding-window call budget. Spending is logged to disk so separate
    runs on the same day share one daily allowance."""

    def __init__(self, limits, ledger):
        self.limits = limits
        self.ledger = ledger
        self.lock = threading.Lock()
        horizon = time.time() - max(w for w, _ in limits)
        self.spent = deque()
        if ledger.exists():
            for line in ledger.read_text().splitlines():
                t, w = json.loads(line)
                if t > horizon:
                    self.spent.append((t, w))

    def take(self, weight):
        while True:
            with self.lock:
                now = time.time()
                wait = 0.0
                for window, cap in self.limits:
                    used = sum(w for t, w in self.spent if now - t < window)
                    if used + weight > cap:
                        oldest = next(t for t, _ in self.spent if now - t < window)
                        wait = max(wait, window - (now - oldest) + 0.5)
                if wait == 0:
                    self.spent.append((now, weight))
                    while self.spent and now - self.spent[0][0] > self.limits[-1][0]:
                        self.spent.popleft()
                    self.ledger.parent.mkdir(parents=True, exist_ok=True)
                    with self.ledger.open("a") as fh:
                        fh.write(json.dumps([now, weight]) + "\n")
                    return
                if wait > 600:
                    print(f"open-meteo budget: waiting {wait / 60:.0f} min for allowance", flush=True)
            time.sleep(min(wait, 30))

    def used(self, window=86400):
        now = time.time()
        return sum(w for t, w in self.spent if now - t < window)


open_meteo_budget = Budget(LIMITS, LEDGER)


def _get(url, attempts=6):
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(url, timeout=60) as res:
                return res.status, res.read()
        except urllib.error.HTTPError as err:
            if err.code == 404:
                return 404, b""
            if err.code in (429, 500, 502, 503, 504) and attempt < attempts - 1:
                time.sleep(60 if err.code == 429 else 2 ** attempt)
                continue
            raise
        except (urllib.error.URLError, TimeoutError, ConnectionError, http.client.IncompleteRead):
            if attempt == attempts - 1:
                raise
            time.sleep(2 ** attempt)


def _cache_path(kind, url, suffix):
    digest = hashlib.sha1(url.encode()).hexdigest()
    return CACHE / kind / digest[:2] / f"{digest}{suffix}"


def open_meteo(url, weight):
    """GET an Open-Meteo URL as JSON, spending `weight` from the budget."""
    path = _cache_path("open-meteo", url, ".json")
    if path.exists():
        return json.loads(path.read_text())
    open_meteo_budget.take(weight)
    status, body = _get(url)
    if status != 200:
        raise RuntimeError(f"Open-Meteo {status}: {url}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(body)
    return json.loads(body)


def fetch_bytes(url):
    """GET raw bytes, caching misses too. Returns None for 404."""
    path = _cache_path("raw", url, ".bin")
    miss = path.with_suffix(".404")
    if path.exists():
        return path.read_bytes()
    if miss.exists():
        return None
    status, body = _get(url)
    path.parent.mkdir(parents=True, exist_ok=True)
    if status == 404:
        miss.touch()
        return None
    path.write_bytes(body)
    return body


def uncached_text(url):
    status, body = _get(url)
    if status != 200:
        raise RuntimeError(f"{status}: {url}")
    return body.decode()
