"""Scorecards (tees, yardage, course rating, slope, hole pars) and course
locations from OpenGolfAPI, for every Capital Region course.

OpenGolfAPI is community data built on OpenStreetMap, licensed ODbL 1.0: the
site must show "© OpenStreetMap contributors via OpenGolfAPI". We use its
courses, scorecards and locations only: NOT its phone numbers (often wrong),
prices (no stated source) or booking links (affiliate links).

Writes data/opengolf.json, which build_courses.py reads, and
data/opengolf_matches.csv so Nick can check which OpenGolfAPI course was
matched to each of ours.

Run from the repo root (no key needed, 1,000 requests a day):
  python3 pipeline/opengolf.py && python3 pipeline/build_courses.py
"""
import csv
import datetime
import json
import math
import re
import time
import urllib.parse
import urllib.request

API = "https://api.opengolfapi.org/v1/courses"
COURSES = "web/data/courses.json"
OUT = "data/opengolf.json"
REVIEW = "data/opengolf_matches.csv"

# Words that don't tell courses apart.
COMMON = {"golf", "club", "course", "country", "cc", "the", "at", "of", "and", "gc", "links", "park", "state",
          "championship", "par", "29", "executive", "municipal", "muni", "town", "city"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "tee-time-hub-pipeline"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print("  retry:", e)
            time.sleep(5 * (attempt + 1))
    return {}


def words(name):
    return {w for w in re.findall(r"[a-z0-9]+", name.lower()) if w not in COMMON}


def km(a_lat, a_lng, b_lat, b_lng):
    p = math.pi / 180
    h = math.sin((b_lat - a_lat) * p / 2) ** 2 + math.cos(a_lat * p) * math.cos(b_lat * p) * math.sin((b_lng - a_lng) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


# OpenGolfAPI entries that match by name but are a different (private) club.
SKIP = {"Colonie Country Club"}


def search_words(name):
    """Search once per distinctive word, since the API matches whole phrases."""
    base = re.sub(r"\(.*?\)", "", name)
    ws = [w for w in re.findall(r"[A-Za-z0-9']+", base) if w.lower() not in COMMON and len(w) >= 4]
    return ws[:3] or [base]


def same_layout(a, b):
    """Two entries for one course: same tee yardages, or one has no tees and they're 1 km apart."""
    ya = sorted(t["yards"] or 0 for t in a["tees"])
    yb = sorted(t["yards"] or 0 for t in b["tees"])
    close = km(a["lat"], a["lng"], b["lat"], b["lng"]) < 1.5
    return (ya and ya == yb) or (close and (not ya or not yb))


def main():
    ours = [c for c in json.load(open(COURSES)) if c["region"] == "capital-region"]
    today = datetime.date.today().isoformat()
    out, review = {}, []
    for c in ours:
        hits = {}
        for w in search_words(c["name"]):
            for h in get(f"{API}/search?" + urllib.parse.urlencode({"q": w, "state": c["state"] or "NY"})).get("courses", []):
                hits[h["id"]] = h
        hits = [h for h in hits.values() if h["name"] not in SKIP]
        mine = words(c["name"])
        scored = []
        for h in hits:
            if h.get("latitude") is None:
                continue
            d = km(c["lat"], c["lng"], h["latitude"], h["longitude"])
            overlap = len(mine & words(h["name"])) / max(len(mine), 1)
            if d <= 35 and overlap >= 0.5:
                scored.append((overlap, -d, h))
        scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
        if not scored:
            review.append([c["id"], c["name"], "", "", "", "no match"])
            print(f"{c['name']}: no match")
            continue
        best = scored[0][0]
        layouts = []
        for overlap, negd, h in scored:
            if overlap < best:
                continue
            tees = get(f"{API}/{h['id']}/tees").get("tees", [])
            holes = get(f"{API}/{h['id']}/holes").get("holes", [])
            layout = {
                "ogId": h["id"],
                "name": h["name"],
                "lat": h["latitude"],
                "lng": h["longitude"],
                "par": h.get("par"),
                "tees": [{"name": t["tee_name"], "gender": t.get("gender"), "yards": t.get("yardage"), "par": t.get("par"),
                          "rating": t.get("course_rating"), "slope": t.get("slope")} for t in tees],
                "holes": [{"n": x["number"], "par": x.get("par"), "hcp": x.get("handicap_index"),
                           "yards": {k: v for k, v in (x.get("yardages") or {}).items() if k != "web"}} for x in holes],
            }
            dup = next((l for l in layouts if same_layout(l, layout)), None)
            if dup:  # keep whichever entry has more rated tees
                if sum(1 for t in layout["tees"] if t["slope"]) > sum(1 for t in dup["tees"] if t["slope"]):
                    layouts[layouts.index(dup)] = layout
                review.append([c["id"], c["name"], h["name"], h["id"], f"{-negd:.1f}", "duplicate entry, merged"])
                continue
            layouts.append(layout)
            review.append([c["id"], c["name"], h["name"], h["id"], f"{-negd:.1f}", "matched"])
            time.sleep(0.3)
        out[c["id"]] = {"source": "OpenGolfAPI (© OpenStreetMap contributors, ODbL)", "checked": today, "layouts": layouts}
        print(f"{c['name']}: {', '.join(l['name'] for l in layouts)}")
    json.dump(out, open(OUT, "w"), indent=1)
    with open(REVIEW, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "our_name", "opengolf_name", "opengolf_id", "km_from_our_pin", "status"])
        w.writerows(review)
    print(f"{len(out)} of {len(ours)} courses matched. Wrote {OUT} and {REVIEW}")


if __name__ == "__main__":
    main()
