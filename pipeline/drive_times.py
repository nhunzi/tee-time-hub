"""
Real drive times on real roads, from OpenStreetMap. Free, no API at search time.

What it does:
  1. Downloads the region's road network from OpenStreetMap (Overpass API), in tiles,
     and caches it in pipeline/.cache/ so re-runs are fast.
  2. Builds a road graph. Each road segment's time = length / speed, where speed is the
     road's posted limit (maxspeed tag) when OSM has it, else a typical speed for that
     kind of road (the SPEED table below). Speeds are scaled by REALISM, since nobody
     averages the limit (lights, turns, stop signs). One-way roads are respected.
  3. For every course, finds the fastest time from every road point to the course
     (Dijkstra on the reversed graph, so one run per course covers the whole region).
  4. Lays a grid over the region (about half a mile apart) and stores, for each grid
     point, the minutes to each course from the nearest road. Points far from any road
     (lakes, forest) are left empty.

Output: web/data/drive/<region>.json, read by web/lib/drive.ts.
  {"region", "south", "west", "step_lat", "step_lng", "rows", "cols", "courses": [ids],
   "minutes": base64 of rows*cols*len(courses) bytes, 255 = no drive time}

Run from the repo root (needs numpy and scipy: pip install numpy scipy):
  python3 pipeline/drive_times.py capital-region

Re-run after adding a course, or every few months for road changes.
Road data © OpenStreetMap contributors, ODbL. The app credits it on the About page.
"""
import base64
import heapq
import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.request

import numpy as np
from scipy.spatial import cKDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURSES = os.path.join(ROOT, "web", "data", "courses.json")
CACHE = os.path.join(ROOT, "pipeline", ".cache")
OUT_DIR = os.path.join(ROOT, "web", "data", "drive")
# Overpass servers, tried in turn when one is busy.
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]

# south, west, north, east: courses plus room around them for golfers driving in.
BOXES = {"capital-region": (42.30, -74.70, 43.55, -73.15)}
TILES = 6  # the box is fetched as TILES x TILES pieces so Overpass doesn't time out

# Typical speed in mph when a road has no posted limit in OSM.
SPEED = {
    "motorway": 65, "motorway_link": 40, "trunk": 55, "trunk_link": 35,
    "primary": 45, "primary_link": 30, "secondary": 40, "secondary_link": 30,
    "tertiary": 35, "tertiary_link": 25, "unclassified": 30, "residential": 25,
    "living_street": 15, "service": 15,
}
# Share of the speed limit actually averaged, by road kind (stops, lights, turns, slowing for bends).
REALISM = {"motorway": 0.95, "trunk": 0.85}
DEFAULT_REALISM = 0.75

GRID_MILES = 0.5
MAX_SNAP_MILES = 1.0  # a grid point farther than this from any road gets no drive time
ACCESS_MPH = 15  # driving from a grid point to the nearest road


def miles(a_lat, a_lng, b_lat, b_lng):
    p = math.pi / 180
    h = math.sin((b_lat - a_lat) * p / 2) ** 2 + math.cos(a_lat * p) * math.cos(b_lat * p) * math.sin((b_lng - a_lng) * p / 2) ** 2
    return 7917.5 * math.asin(math.sqrt(h))


def fetch_tile(s, w, n, e):
    """Roads in one tile, cached as raw Overpass JSON."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f"roads_{s:.3f}_{w:.3f}_{n:.3f}_{e:.3f}.json")
    if os.path.exists(path):
        return json.load(open(path))
    kinds = "|".join(SPEED)
    query = f"""[out:json][timeout:180];
way["highway"~"^({kinds})$"]["access"!~"private|no"]({s},{w},{n},{e});
(._;>;);
out body qt;"""
    for attempt in range(6):
        try:
            req = urllib.request.Request(OVERPASS[attempt % len(OVERPASS)], data=urllib.parse.urlencode({"data": query}).encode(),
                                         headers={"User-Agent": "tee-time-hub-pipeline/1.0"})
            raw = urllib.request.urlopen(req, timeout=300).read()
            if not raw.lstrip().startswith(b"{"):  # Overpass answers errors as an HTML page
                raise ValueError(raw[:200].decode(errors="replace"))
            data = json.loads(raw)
            json.dump(data, open(path, "w"))
            return data
        except Exception as err:  # Overpass is busy now and then; wait and retry
            print(f"  tile retry {attempt + 1}: {err}")
            time.sleep(10 * (attempt + 1))
    raise SystemExit("Overpass kept failing; try again later.")


def speed_mph(tags):
    kind = tags.get("highway", "")
    posted = None
    m = re.match(r"(\d+)\s*(mph)?", tags.get("maxspeed", ""))
    if m:
        posted = int(m[1]) if m[2] or int(m[1]) <= 80 else int(m[1]) * 0.621  # bare numbers in the US are mph
    base = posted or SPEED.get(kind, 25)
    root = kind.replace("_link", "")
    return base * REALISM.get(root, DEFAULT_REALISM)


def build_graph(box):
    s, w, n, e = box
    lat_step, lng_step = (n - s) / TILES, (e - w) / TILES
    coords = {}
    edges = []  # (from_node, to_node, minutes)
    seen_ways = set()
    for i in range(TILES):
        for j in range(TILES):
            ts, tw = s + i * lat_step, w + j * lng_step
            print(f"tile {i * TILES + j + 1}/{TILES * TILES}")
            data = fetch_tile(round(ts, 3), round(tw, 3), round(ts + lat_step, 3), round(tw + lng_step, 3))
            for el in data["elements"]:
                if el["type"] == "node":
                    coords[el["id"]] = (el["lat"], el["lon"])
            for el in data["elements"]:
                if el["type"] != "way" or el["id"] in seen_ways:
                    continue
                seen_ways.add(el["id"])
                tags = el.get("tags", {})
                mph = speed_mph(tags)
                oneway = tags.get("oneway") in ("yes", "1", "true") or tags.get("highway") in ("motorway", "motorway_link") or tags.get("junction") == "roundabout"
                reverse = tags.get("oneway") == "-1"
                nodes = [x for x in el["nodes"] if x in coords]
                for a, b in zip(nodes, nodes[1:]):
                    d = miles(*coords[a], *coords[b])
                    t = d / mph * 60
                    if reverse:
                        edges.append((b, a, t))
                    else:
                        edges.append((a, b, t))
                        if not oneway:
                            edges.append((b, a, t))
    used = sorted({a for a, _, _ in edges} | {b for _, b, _ in edges})
    index = {nid: k for k, nid in enumerate(used)}
    pts = np.array([coords[nid] for nid in used])
    rev = [[] for _ in used]  # reversed graph: rev[b] holds (a, t) for each road a -> b
    for a, b, t in edges:
        rev[index[b]].append((index[a], t))
    print(f"{len(used):,} road points, {len(edges):,} road segments")
    return pts, rev


def dijkstra_to(target, rev, n):
    """Minutes from every road point to target, following one-ways the right way."""
    dist = np.full(n, np.inf)
    dist[target] = 0.0
    heap = [(0.0, target)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue
        for v, t in rev[u]:
            nd = d + t
            if nd < dist[v]:
                dist[v] = nd
                heapq.heappush(heap, (nd, v))
    return dist


def main(region):
    box = BOXES[region]
    courses = [c for c in json.load(open(COURSES)) if c["region"] == region and c.get("lat") is not None]
    pts, rev = build_graph(box)
    # Flat-earth coordinates (miles) for nearest-road lookups.
    mid = math.radians((box[0] + box[2]) / 2)
    def xy(lat, lng):
        return np.column_stack([np.asarray(lng) * 69.17 * math.cos(mid), np.asarray(lat) * 69.0])
    tree = cKDTree(xy(pts[:, 0], pts[:, 1]))

    s, w, n, e = box
    step_lat = GRID_MILES / 69.0
    step_lng = GRID_MILES / (69.17 * math.cos(mid))
    rows = int((n - s) / step_lat) + 1
    cols = int((e - w) / step_lng) + 1
    glat = s + np.arange(rows) * step_lat
    glng = w + np.arange(cols) * step_lng
    LAT, LNG = np.meshgrid(glat, glng, indexing="ij")
    gd, gi = tree.query(xy(LAT.ravel(), LNG.ravel()))
    on_road = gd <= MAX_SNAP_MILES
    access = gd / ACCESS_MPH * 60

    out = np.full((rows * cols, len(courses)), 255, dtype=np.uint8)
    for k, c in enumerate(courses):
        # A course is reached at the road point nearest its location (its entrance, roughly).
        cd, ci = tree.query(xy([c["lat"]], [c["lng"]]))
        dist = dijkstra_to(int(ci[0]), rev, len(pts))
        minutes = dist[gi] + access + cd[0] / ACCESS_MPH * 60
        ok = on_road & np.isfinite(minutes) & (minutes < 254.5)
        out[ok, k] = np.round(minutes[ok]).astype(np.uint8)
        print(f"{k + 1}/{len(courses)} {c['name']}: {ok.sum():,} grid points")

    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, f"{region}.json")
    json.dump({
        "region": region, "south": s, "west": w, "step_lat": step_lat, "step_lng": step_lng,
        "rows": rows, "cols": cols, "courses": [c["id"] for c in courses],
        "built": time.strftime("%Y-%m-%d"),
        "minutes": base64.b64encode(out.tobytes()).decode(),
    }, open(path, "w"))
    print(f"Wrote {os.path.relpath(path, ROOT)}: {rows}x{cols} grid, {len(courses)} courses, {os.path.getsize(path) / 1e6:.1f} MB")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "capital-region")
