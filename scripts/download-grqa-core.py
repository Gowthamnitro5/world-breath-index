import os
import time
import urllib.request

FILES = [
    ("data/water/DO_GRQA.csv", "https://zenodo.org/api/records/5101057/files/DO_GRQA.csv/content", 634768755),
    ("data/water/NO3N_GRQA.csv", "https://zenodo.org/api/records/5101057/files/NO3N_GRQA.csv/content", 489181717),
    ("data/water/pH_GRQA.csv", "https://zenodo.org/api/records/5101057/files/pH_GRQA.csv/content", 494687092),
]

def download(path, url, target):
    for attempt in range(1, 10):
        have = os.path.getsize(path) if os.path.exists(path) else 0
        if have >= target:
            print(path, "complete", have, flush=True)
            return
        headers = {"User-Agent": "WorldBreathIndex/0.1"}
        mode = "ab" if have else "wb"
        if have:
            headers["Range"] = f"bytes={have}-"
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=300) as res, open(path, mode) as out:
                print(path, "status", res.status, "from", have, flush=True)
                if have and res.status == 200:
                    out.close()
                    os.remove(path)
                    continue
                total = have
                while True:
                    chunk = res.read(1024 * 1024)
                    if not chunk:
                        break
                    out.write(chunk)
                    total += len(chunk)
                    if total % (25 * 1024 * 1024) < 1024 * 1024:
                        print(path, "downloaded", total, flush=True)
            if os.path.getsize(path) >= target * 0.99:
                print(path, "done", os.path.getsize(path), flush=True)
                return
        except Exception as error:
            print(path, "attempt", attempt, error, flush=True)
            time.sleep(min(20, attempt * 3))
    raise SystemExit(f"incomplete {path}")

for item in FILES:
    download(*item)
