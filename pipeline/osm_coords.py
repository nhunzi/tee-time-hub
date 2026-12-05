"""
Real course coordinates from OpenStreetMap golf course outlines (leisure=golf_course).

For each course in web/data/courses.json, finds the OSM golf course with the most
similar name within 25 km of its current (approximate) location, and writes the
outline's centre to data/coords.csv. build_courses.py then uses those coordinates.

Run from the repo root, then rebuild:
  python3 pipeline/osm_coords.py
  python3 pipeline/build_courses.py

Check the "review" rows in data/coords.csv by hand: they are weak name matches.
OSM data is © OpenStreetMap contributors, ODbL. The app credits it.
"""
import csv
import json
import math
import os
import re
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURSES = os.path.join(ROOT, "web", "data", "courses.json")
OUT = os.path.join(ROOT, "data", "coords.csv")
OVERPASS = "https://overpass-api.de/api/interpreter"

# south, west, north, east
BOXES = {"phoenix": (32.8, -113.0, 34.2, -111.3), "capital-region": (42.3, -74.8, 43.6, -73.2)}

STOP = {"golf", "club", "course", "courses", "country", "cc", "gc", "the", "at", "and", "&", "of", "resort", "links"}


def words(name):
    return {w for w in re.findall(r"[a-z0-9]+", name.lower()) if w not in STOP}


def km(a_lat, a_lng, b_lat, b_lng):
    p = math.pi / 180
    h = (math.sin((b_lat - a_lat) * p / 2) ** 2
         + math.cos(a_lat * p) * math.cos(b_lat * p) * math.sin((b_lng - a_lng) * p / 2) ** 2)
    return 12742 * math.asin(math.sqrt(h))


def fetch_osm(box):
    s, w, n, e = box
    q = (f'[out:json][timeout:90];(way["leisure"="golf_course"]({s},{w},{n},{e});'
         f'relation["leisure"="golf_course"]({s},{w},{n},{e}););out center tags;')
    req = urllib.request.Request(OVERPASS, data=urllib.parse.urlencode({"data": q}).encode(),
                                 headers={"User-Agent": "tee-time-hub-pipeline"})
    elements = json.load(urllib.request.urlopen(req, timeout=120))["elements"]
    return [{"osm_id": f"{el['type']}/{el['id']}", "name": el["tags"].get("name", ""),
             "lat": el["center"]["lat"], "lng": el["center"]["lon"]}
            for el in elements if el.get("center") and el.get("tags", {}).get("name")]


def main():
    courses = json.load(open(COURSES))
    rows = []
    for region, box in BOXES.items():
        osm = fetch_osm(box)
        print(f"{region}: {len(osm)} named OSM golf courses")
        for c in (c for c in courses if c["region"] == region):
            cw = words(c["name"])
            best, best_score = None, 0.0
            for o in osm:
                d = km(c["lat"], c["lng"], o["lat"], o["lng"])
                if d > 25:
                    continue
                ow = words(o["name"])
                if not cw or not ow:
                    continue
                overlap = len(cw & ow) / len(cw | ow)
                score = overlap - d / 250  # prefer the nearer of two equal names
                if score > best_score:
                    best, best_score = o, score
            if best:
                rows.append({"id": c["id"], "lat": round(best["lat"], 5), "lng": round(best["lng"], 5),
                             "osm_id": best["osm_id"], "osm_name": best["name"],
                             "match": "good" if best_score >= 0.5 else "review"})
    with open(OUT, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["id", "lat", "lng", "osm_id", "osm_name", "match"])
        w.writeheader()
        w.writerows(rows)
    n = len(courses)
    good = sum(1 for r in rows if r["match"] == "good")
    print(f"Matched {len(rows)} of {n} courses ({good} good, {len(rows) - good} to review). Wrote data/coords.csv")


if __name__ == "__main__":
    main()
