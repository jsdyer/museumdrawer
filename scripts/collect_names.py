"""Refresh only the small offline Catalogue of Life examples, on demand."""
from datetime import datetime, timezone
import json
from pathlib import Path
import re
from time import sleep
from urllib.parse import urlencode
from urllib.request import Request, urlopen

FOLDER = Path(__file__).resolve().parents[1] / "web/names"
API = "https://api.checklistbank.org/dataset/"


def read(url):
    request = Request(url, headers={"User-Agent": "MuseumDrawer/1.0 (https://coolcode.ca/museumdrawer/)"})
    with urlopen(request, timeout=30) as response:
        return json.loads(response.read(2_000_000))


def extract(names, fetch=read, gap=1):
    release = fetch(API + "3LR")
    if (release.get("title") != "Catalogue of Life" or release.get("license") != "cc by"
            or not isinstance(release.get("key"), int)
            or not re.fullmatch(r"10\.48580/[\w.-]+", release.get("doi", ""))):
        raise ValueError("Unexpected Catalogue of Life release or licence")
    if not isinstance(names, list) or not names or len(set(names)) != len(names):
        raise ValueError("Supply distinct example names")
    saved = {key: release[key] for key in ("key", "version", "issued", "doi")}
    saved["examples"] = []
    for name in names:
        if not isinstance(name, str) or not 2 <= len(name.strip()) <= 100:
            raise ValueError("Expected a scientific name")
        sleep(gap)
        query = urlencode(dict(q=name, content="SCIENTIFIC_NAME", type="EXACT", limit=1))
        url = f"{API}{release['key']}/nameusage/search?{query}"
        page = fetch(url)
        if page.get("total") != 1 or len(page.get("result", [])) != 1:
            raise ValueError(f"Expected one unambiguous example for {name}")
        hit = page["result"][0]
        usage = hit["usage"]
        if (usage["name"]["scientificName"] != name or usage["datasetKey"] != release["key"]
                or not re.fullmatch(r"[A-Za-z0-9_-]+", usage["id"]) or not usage["status"]):
            raise ValueError(f"Unexpected name or release for {name}")
        # Retain only the displayed fields. Never copy provider HTML into the app.
        def entry(record):
            return {"id": record["id"], "status": record["status"],
                    "name": {k: record["name"][k] for k in ("scientificName", "authorship", "rank")
                             if k in record["name"]}}
        record = entry(usage)
        record["datasetKey"] = release["key"]
        if usage.get("accepted"):
            record["accepted"] = entry(usage["accepted"])
        row = {"usage": record, "sectorDatasetKey": hit.get("sectorDatasetKey"),
               "vernacularNames": hit.get("vernacularNames", []),
               "classification": [{"name": i["name"], "rank": i.get("rank")} for i in hit["classification"]]}
        saved["examples"].append({"query": name, "url": url, "hit": row})
    saved["checked"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    return saved


if __name__ == "__main__":
    data = extract(json.loads((FOLDER / "config.json").read_text())["examples"])
    target = FOLDER / "opening.json"
    temporary = target.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(target)
    print(f"Saved {len(data['examples'])} examples from {data['version']} ({data['doi']})")
