"""
Real drive times on real roads, from OpenStreetMap. Free, no API at search time.

What it does:
  1. Downloads New York's OpenStreetMap file from Geofabrik (about 450 MB, once; kept
     in pipeline/.cache/) and keeps the drivable roads inside the region's box.
  2. Builds a road graph. Each road segment's time = length / speed, where speed is the
     road's posted limit (maxspeed tag) when OSM has it, else a typical speed for that
     kind of road (the SPEED table below). Speeds are scaled by REALISM, since nobody
     averages the limit (lights, turns, stop signs). One-way roads are respected.
  3. For every course, finds the fastest time from every road point to the course
     (scipy's Dijkstra on the reversed graph, so one run per course covers the region).
  4. Lays a grid over the region (about half a mile apart) and stores, for each grid
     point, the minutes to each course from the nearest road. Points far from any road
     (lakes, forest) are left empty.

Output: web/data/drive/<region>.json, read by web/lib/drive.ts.
  {"region", "south", "west", "step_lat", "step_lng", "rows", "cols", "courses": [ids],
   "minutes": base64 of rows*cols*len(courses) bytes, 255 = no drive time}

Run from the repo root (needs: pip3 install numpy scipy osmium):
  python3 pipeline/drive_times.py capital-region
Or with a .osm.pbf file you already have:
  python3 pipeline/drive_times.py capital-region path/to/file.osm.pbf

Re-run after adding a course, or every few months for road changes.
Road data © OpenStreetMap contributors, ODbL. The app credits it on the About page.
"""
import base64
import json
import math
import os
import re
import sys
import time
import urllib.request

import numpy as np
import osmium
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURSES = os.path.join(ROOT, "web", "data", "courses.json")
CACHE = os.path.join(ROOT, "pipeline", ".cache")
OUT_DIR = os.path.join(ROOT, "web", "data", "drive")
# The whole state's OpenStreetMap data, the same source asap.golf uses. Updated daily.
EXTRACT = "https://download.geofabrik.de/north-america/us/new-york-latest.osm.pbf"

# south, west, north, east: courses plus room around them for golfers driving in.
BOXES = {"capital-region": (42.30, -74.70, 43.55, -73.15)}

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


def download_extract():
    """The state's whole OpenStreetMap file from Geofabrik (one download, cached)."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, os.path.basename(EXTRACT))
    if os.path.exists(path):
        return path
    print(f"Downloading {EXTRACT} (about 450 MB, once)")
    part = path + ".part"
    with urllib.request.urlopen(urllib.request.Request(EXTRACT, headers={"User-Agent": "tee-time-hub-pipeline/1.0"}), timeout=120) as r, open(part, "wb") as f:
        total = int(r.headers.get("Content-Length") or 0)
        done, shown = 0, 0
        while True:
            chunk = r.read(1 << 20)
            if not chunk:
                break
            f.write(chunk)
            done += len(chunk)
            if done - shown >= 25 << 20:  # a line every 25 MB
                shown = done
                print(f"  {done >> 20} of {total >> 20} MB")
    os.replace(part, path)
    return path


class Roads(osmium.SimpleHandler):
    """Keeps drivable roads that touch the box: their node ids, positions and tags."""

    def __init__(self, box):
        super().__init__()
        self.box = box
        self.coords = {}
        self.ways = []  # (node ids, tags)

    def way(self, w):
        kind = w.tags.get("highway")
        if kind not in SPEED or w.tags.get("access") in ("private", "no"):
            return
        s, west, n, e = self.box
        ids, pts, inside = [], [], False
        for nd in w.nodes:
            loc = nd.location
            if not loc.valid():
                continue
            lat, lng = loc.lat, loc.lon
            inside = inside or (s <= lat <= n and west <= lng <= e)
            ids.append(nd.ref)
            pts.append((lat, lng))
        if inside and len(ids) > 1:
            self.coords.update(zip(ids, pts))
            tags = {k: w.tags.get(k) for k in ("highway", "maxspeed", "oneway", "junction") if k in w.tags}
            self.ways.append((ids, tags))


def speed_mph(tags):
    kind = tags.get("highway", "")
    posted = None
    m = re.match(r"(\d+)\s*(mph)?", tags.get("maxspeed", ""))
    if m:
        posted = int(m[1]) if m[2] or int(m[1]) <= 80 else int(m[1]) * 0.621  # bare numbers in the US are mph
    base = posted or SPEED.get(kind, 25)
    root = kind.replace("_link", "")
    return base * REALISM.get(root, DEFAULT_REALISM)


def build_graph(box, pbf):
    print(f"Reading roads from {os.path.basename(pbf)} (a few minutes)")
    roads = Roads(box)
    roads.apply_file(pbf, locations=True, idx="sparse_mem_array")
    coords = roads.coords
    frm, to, mins = [], [], []
    for ids, tags in roads.ways:
        mph = speed_mph(tags)
        oneway = tags.get("oneway") in ("yes", "1", "true") or tags.get("highway") in ("motorway", "motorway_link") or tags.get("junction") == "roundabout"
        reverse = tags.get("oneway") == "-1"
        for a, b in zip(ids, ids[1:]):
            t = miles(*coords[a], *coords[b]) / mph * 60 + 1e-6  # never exactly 0
            if reverse:
                a, b = b, a
            frm.append(a); to.append(b); mins.append(t)
            if not oneway and not reverse:
                frm.append(b); to.append(a); mins.append(t)
    used = np.unique(np.array(frm + to, dtype=np.int64))
    pts = np.array([coords[nid] for nid in used])
    fi = np.searchsorted(used, np.array(frm, dtype=np.int64))
    ti = np.searchsorted(used, np.array(to, dtype=np.int64))
    t = np.array(mins)
    # Same segment listed twice: keep the faster (a sparse matrix would add them).
    order = np.lexsort((t, ti, fi))
    fi, ti, t = fi[order], ti[order], t[order]
    first = np.ones(len(t), dtype=bool)
    first[1:] = (fi[1:] != fi[:-1]) | (ti[1:] != ti[:-1])
    n = len(used)
    # Reversed graph (to -> from), so one run from a course gives every point's time TO it.
    rev = csr_matrix((t[first], (ti[first], fi[first])), shape=(n, n))
    print(f"{n:,} road points, {int(first.sum()):,} road segments")
    return pts, rev


def main(region):
    box = BOXES[region]
    courses = [c for c in json.load(open(COURSES)) if c["region"] == region and c.get("lat") is not None]
    pbf = sys.argv[2] if len(sys.argv) > 2 else download_extract()
    pts, rev = build_graph(box, pbf)
    # Flat-earth coordinates (miles) for nearest-road lookups.
    mid = math.radians((box[0] + box[2]) / 2)
    def xy(lat, lng):
        return np.column_stack([np.asarray(lng) * 69.17 * math.cos(mid), np.asarray(lat) * 69.0])
    # Snap only to the main road network: a course or grid point next to an isolated bit
    # of road (a private drive, a parking lot drawn on its own) would get no route at all.
    _, label = connected_components(rev, directed=True, connection="weak")
    main_net = np.flatnonzero(label == np.bincount(label).argmax())
    tree = cKDTree(xy(pts[main_net, 0], pts[main_net, 1]))

    s, w, n, e = box
    step_lat = GRID_MILES / 69.0
    step_lng = GRID_MILES / (69.17 * math.cos(mid))
    rows = int((n - s) / step_lat) + 1
    cols = int((e - w) / step_lng) + 1
    glat = s + np.arange(rows) * step_lat
    glng = w + np.arange(cols) * step_lng
    LAT, LNG = np.meshgrid(glat, glng, indexing="ij")
    gd, gi = tree.query(xy(LAT.ravel(), LNG.ravel()))
    gi = main_net[gi]
    on_road = gd <= MAX_SNAP_MILES
    access = gd / ACCESS_MPH * 60

    out = np.full((rows * cols, len(courses)), 255, dtype=np.uint8)
    for k, c in enumerate(courses):
        # A course is reached at the road point nearest its location (its entrance, roughly).
        cd, ci = tree.query(xy([c["lat"]], [c["lng"]]))
        dist = dijkstra(rev, indices=int(main_net[ci[0]]))
        minutes = dist[gi] + access + cd[0] / ACCESS_MPH * 60
        ok = on_road & np.isfinite(minutes) & (minutes < 254.5)
        out[ok, k] = np.round(minutes[ok]).astype(np.uint8)
        print(f"{k + 1}/{len(courses)} {c['name']}: {ok.sum():,} grid points, entrance {cd[0]:.2f} mi from the road")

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
