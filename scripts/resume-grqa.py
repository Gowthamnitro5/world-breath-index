import os
import time
import urllib.request

PATH = "data/water/GRQA_data_v1.3.zip"
URL = "https://zenodo.org/api/records/7056647/files/GRQA_data_v1.3.zip/content"
TARGET = 1147594029

def download_once():
    have = os.path.getsize(PATH) if os.path.exists(PATH) else 0
    if have >= TARGET:
        print("already complete", have, flush=True)
        return True
    headers = {"User-Agent": "WorldBreathIndex/0.1"}
    if have:
        headers["Range"] = f"bytes={have}-"
    req = urllib.request.Request(URL, headers=headers)
    with urllib.request.urlopen(req, timeout=300) as res, open(PATH, "ab" if have else "wb") as out:
        print("status", res.status, "from", have, flush=True)
        if have and res.status == 200:
            # Server ignored Range; restart cleanly.
            out.close()
            os.remove(PATH)
            return False
        total = have
        while True:
            chunk = res.read(1024 * 1024)
            if not chunk:
                break
            out.write(chunk)
            total += len(chunk)
            if total % (25 * 1024 * 1024) < 1024 * 1024:
                print("downloaded", total, flush=True)
    return os.path.getsize(PATH) >= TARGET

for attempt in range(1, 9):
    try:
        if download_once():
            print("done", os.path.getsize(PATH), flush=True)
            break
    except Exception as error:
        print("attempt", attempt, "failed", error, flush=True)
        time.sleep(min(30, attempt * 4))
else:
    raise SystemExit(f"incomplete {os.path.getsize(PATH) if os.path.exists(PATH) else 0}")
