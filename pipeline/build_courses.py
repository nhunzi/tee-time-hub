"""
Build web/data/courses.json, the one course file the app reads.

Inputs (all in data/):
  phoenix-courses.json         147 Phoenix-area courses (estimated coords and prices)
  capital-region-courses.csv   56 Capital Region courses (booking info, no coords)
  ../src/courses.json          hand-checked overrides for key Phoenix courses
  coords.csv                   optional: OSM coordinates from osm_coords.py
  overrides.csv                optional: your corrections, one row per course id (wins over everything)

  capital-region-rates.csv     rates and season dates you collect from course websites

Run from the repo root:
  python3 pipeline/build_courses.py

Only the regions in REGIONS are built. Private clubs are left out.
Prices come only from the rates sheet (the course's own published rates), with
their source and the date checked. No estimates: a course without collected
rates shows "Rates not posted" in the app.
"""
import csv
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
OUT = os.path.join(ROOT, "web", "data", "courses.json")

# Regions the app serves. Phoenix data stays in data/ but is not built.
REGIONS = ["capital-region"]

# Typical season when a course's own dates aren't in the rates sheet (month-day).
DEFAULT_SEASON = {"capital-region": ("04-01", "11-15"), "phoenix": ("01-01", "12-31")}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def parse_holes(text):
    """'18 (exec)' -> (18, 'executive'); '9 (par 3)' -> (9, 'par 3'); '27' -> (27, 'regulation')."""
    t = (text or "").lower()
    m = re.match(r"\s*(\d+)", t)
    holes = int(m.group(1)) if m else 18
    layout = "regulation"
    if t.startswith(("9 (par 3)", "18 (par 3)")) or "par 29" in t:
        layout = "par 3"
    elif "exec" in t.split("+")[0]:
        layout = "executive"
    return holes, layout


def price_range(text):
    nums = [int(n) for n in re.findall(r"\d+", text or "")]
    return (nums[0], nums[-1]) if nums else (None, None)


# ---------- Phoenix ----------

# Hand-checked records in src/courses.json, matched by a substring of the full course name.
PHX_OVERRIDES = [
    ("Encanto Golf Course", "Encanto 18"), ("Encanto 9", "Encanto Short 9"), ("Palo Verde", "Palo Verde"),
    ("Aguila Golf Course", "Aguila 18"), ("Aguila 9", "Aguila 9"), ("Cave Creek Golf", "Cave Creek Golf Course"),
    ("Papago", "Papago Golf Club"), ("Grand Canyon", "Grand Canyon University GC"),
    ("Stadium", "TPC Scottsdale Stadium"), ("Champions", "TPC Scottsdale Champions"),
    ("Talking Stick", "Talking Stick"), ("Ken McDonald", "Ken McDonald"), ("Rolling Hills", "Rolling Hills (Tempe)"),
    ("Dobson", "Dobson Ranch"), ("Wigwam", "The Wigwam"), ("Grayhawk", "Grayhawk"), ("We-Ko-Pa", "We-Ko-Pa"),
]


def build_phoenix():
    full = json.load(open(os.path.join(DATA, "phoenix-courses.json")))["courses"]
    seed = {c["name"]: c for c in json.load(open(os.path.join(ROOT, "src", "courses.json")))}
    out = []
    for f in full:
        if f["access"] == "Private":
            continue
        holes, layout = parse_holes(f["holes"])
        lo, hi = price_range(f["peak_price_est"])
        system = f["booking_system"]
        c = {
            "id": slug(f["course"]),
            "region": "phoenix",
            "name": f["course"],
            "city": f["city"],
            "state": "AZ",
            "lat": f["lat"],
            "lng": f["lng"],
            "coordQuality": "approximate",
            "access": f["access"],
            "holes": holes,
            "layout": layout,
            "bookingSystem": None if system.startswith("Unknown") or system == "None" else system,
            "bookingMethod": "online" if f["booking_url"] else "unknown",
            "bookingUrl": f["booking_url"] or None,
            "phone": None,
            "website": f["website"] or None,
            "gnFacility": f["golfnow_facility_id"],
            "placeId": None,
            "address": None,
            "price": {
                "kind": "estimate" if lo else None,
                "low": lo, "high": hi, "weekday": None, "weekend": None, "twilight": None,
                "source": "Tee Time Hub estimate" if lo else None, "sourceUrl": None, "checked": f["checked"],
            },
            "tier": f["quality_tier_guess"] or None,
            "status": "open",
            "notes": f["notes"] or None,
            "confidence": f["confidence"],
        }
        for sub, name in PHX_OVERRIDES:
            if sub.lower() in f["course"].lower() and name in seed:
                s = seed[name]
                if s.get("priceSrc"):
                    # posted rate: 'price' is the standard green fee, 'twilight' if published
                    c["price"].update(kind="posted", low=s["price"], high=s["price"], weekday=s["price"],
                                      weekend=s["price"], twilight=s.get("twilight"), source=s["priceSrc"],
                                      sourceUrl="https://www.phoenix.gov/parks/golf")
                if s.get("lat") and s.get("bookVerified"):
                    c["lat"], c["lng"], c["coordQuality"] = s["lat"], s["lon"], "checked"
                if s.get("book") and s.get("bookVerified") and not c["bookingUrl"]:
                    c["bookingUrl"], c["bookingMethod"] = s["book"], "online"
                if s.get("system") and not c["bookingSystem"]:
                    c["bookingSystem"] = s["system"]
                if s.get("gnFacility") and not c["gnFacility"]:
                    c["gnFacility"] = s["gnFacility"]
                break
        out.append(c)
    return out


# ---------- Capital Region ----------

# No course coordinates yet. Town centres stand in until the Places lookup runs
# (pipeline/places_lookup.py). Accurate to a few miles, flagged "town centre".
TOWN_CENTRES = {
    "Clifton Park": (42.866, -73.770), "Rexford": (42.850, -73.876), "Ballston Spa": (43.001, -73.849),
    "Schenectady": (42.814, -73.940), "Mechanicville": (42.903, -73.687), "Colonie (Schenectady addr)": (42.780, -73.860),
    "Galway": (43.018, -74.031), "Rotterdam": (42.787, -73.971), "Saratoga Springs": (43.083, -73.785),
    "Latham": (42.747, -73.759), "Princetown / Duanesburg": (42.800, -74.100), "Amsterdam": (42.939, -74.188),
    "Altamont": (42.701, -74.034), "Guilderland": (42.704, -73.911), "Duanesburg": (42.763, -74.135),
    "Troy": (42.728, -73.692), "Porter Corners": (43.137, -73.865), "Albany": (42.653, -73.756),
    "Greenwich": (43.090, -73.498), "Gloversville": (43.053, -74.344), "Gansevoort": (43.194, -73.649),
    "Buskirk": (42.962, -73.441), "Johnstown": (43.007, -74.374), "Northville": (43.226, -74.172),
    "Cambridge": (43.028, -73.381), "Castleton-on-Hudson": (42.531, -73.751), "Averill Park": (42.636, -73.554),
    "Fort Edward": (43.267, -73.585), "Queensbury": (43.377, -73.613), "Ravena": (42.478, -73.816),
    "Cobleskill": (42.678, -74.486),
}

# Courses whose notes say they may be closed. The app shows a warning instead of hiding them.
CHECK_STATUS = ["Capital Hills at Albany", "Kingsboro Golf Club", "Olde Post Road", "Wedgewood Golf Club"]


def build_capital_region():
    rows = list(csv.DictReader(open(os.path.join(DATA, "capital-region-courses.csv"))))
    out = []
    for r in rows:
        if r["access"].startswith("Private"):
            continue
        holes, layout = parse_holes(r["holes"])
        lat, lng = TOWN_CENTRES.get(r["town"], (None, None))
        method = r["booking_method"].lower()
        system = r["booking_system"]
        access = "Public"
        if "muni" in r["access"]:
            access = "Muni"
        elif "state park" in r["access"]:
            access = "State park"
        elif "semi" in r["access"]:
            access = "Semi-private"
        out.append({
            "id": slug(r["course"]),
            "region": "capital-region",
            "name": r["course"],
            "city": r["town"].replace(" (Schenectady addr)", ""),
            "state": "NY",
            "lat": lat,
            "lng": lng,
            "coordQuality": "town centre",
            "access": access,
            "holes": holes,
            "layout": layout,
            "bookingSystem": None if system in ("None", "None found", "Unknown", "n/a") else system,
            "bookingMethod": "online" if method.startswith("online") and "closed" not in method
                             else "phone" if method.startswith("phone")
                             else "walk-on" if method.startswith("walk")
                             else "unknown",
            "bookingUrl": r["booking_url"] or None,
            "phone": r["phone"] or None,
            "website": r["website"] or None,
            "gnFacility": None,
            "placeId": None,
            "address": None,
            "price": {"kind": None, "low": None, "high": None, "weekday": None, "weekend": None, "twilight": None,
                      "source": None, "sourceUrl": None, "checked": None},
            "tier": None,
            "status": "check" if r["course"] in CHECK_STATUS else "open",
            "notes": r["notes"] or None,
            "confidence": r["confidence"],
        })
    return out


def apply_place_ids(courses):
    """data/place_ids.csv from pipeline/google_place_ids.py: columns id, place_id, google_name, google_address, km_off.

    Google allows storing place IDs. Rows with an empty place_id, or a match more than
    20 km from our pin, are skipped (likely the wrong place); fix those by hand.
    """
    path = os.path.join(DATA, "place_ids.csv")
    if not os.path.exists(path):
        return 0
    by_id = {c["id"]: c for c in courses}
    n = 0
    for r in csv.DictReader(open(path)):
        c = by_id.get(r["id"])
        if not c or not r.get("place_id"):
            continue
        if r.get("km_off") and float(r["km_off"]) > 20:
            print(f"place_ids.csv: {r['id']} matched {r['google_name']!r} {r['km_off']} km away; skipped")
            continue
        c["placeId"] = r["place_id"]
        n += 1
    return n


def apply_coords(courses):
    """data/coords.csv (from osm_coords.py): replace approximate coordinates with OSM ones."""
    path = os.path.join(DATA, "coords.csv")
    if not os.path.exists(path):
        return 0
    by_id = {c["id"]: c for c in courses}
    n = 0
    for r in csv.DictReader(open(path)):
        c = by_id.get(r["id"])
        if c and r["match"] == "good":
            c["lat"], c["lng"], c["coordQuality"] = float(r["lat"]), float(r["lng"]), "OpenStreetMap"
            n += 1
    return n


LAYOUT_NOISE = {"golf", "club", "course", "country", "cc", "at", "of", "the", "public"}


def apply_opengolf(courses):
    """data/opengolf.json (from opengolf.py): scorecards, and real course locations
    in place of town centres. OpenGolfAPI data is ODbL; the app credits it."""
    path = os.path.join(DATA, "opengolf.json")
    if not os.path.exists(path):
        return 0
    data = json.load(open(path))
    n = 0
    for c in courses:
        og = data.get(c["id"])
        if not og or not og["layouts"]:
            continue
        mine = set(re.findall(r"[a-z0-9]+", c["name"].lower())) | LAYOUT_NOISE
        layouts = []
        for l in og["layouts"]:
            words = [w for w in re.findall(r"[A-Za-z0-9]+", l["name"]) if w.lower() not in mine]
            layouts.append({**l, "name": " ".join(words) if len(og["layouts"]) > 1 else ""})
        layouts.sort(key=lambda l: -(l["par"] or 0))  # the full course first, then executive nines
        c["scorecard"] = {"source": og["source"], "checked": og["checked"], "layouts": layouts}
        if c["coordQuality"] == "town centre":
            c["lat"], c["lng"], c["coordQuality"] = layouts[0]["lat"], layouts[0]["lng"], "OpenStreetMap via OpenGolfAPI"
        n += 1
    return n


def add_golfnow_links(courses):
    """Courses with a known GolfNow facility but no booking link get the GolfNow facility page."""
    for c in courses:
        if c["gnFacility"] and not c["bookingUrl"]:
            c["bookingUrl"] = f"https://www.golfnow.com/tee-times/facility/{c['gnFacility']}/search"
            c["bookingMethod"] = "online"
            c["bookingSystem"] = c["bookingSystem"] or "GolfNow"


def cart_flag(value):
    """yes -> True, no -> False, blank -> None (the page didn't say, so the app says nothing)."""
    v = (value or "").strip().lower()
    if v in ("yes", "y", "true", "1"):
        return True
    if v in ("no", "n", "false", "0"):
        return False
    return None


def parse_time_rates(text, course_id):
    """time_rates column: price changes during the day, separated by ";".
    Each is "<days> <HH:MM> <price>": from that time on, on those days, a round costs <price>.
    days is all, weekday or weekend. Example: "weekend 12:00 50; all 16:00 35".
    Returns [{"days": "weekend", "from": 720, "amount": 50}, ...] sorted by time (from = minutes after midnight).
    """
    out = []
    for part in (text or "").split(";"):
        part = part.strip()
        if not part:
            continue
        m = re.fullmatch(r"(all|weekday|weekend)\s+(\d{1,2}):(\d{2})\s+\$?(\d+(?:\.\d+)?)", part)
        if not m:
            print(f"capital-region-rates.csv: {course_id} time_rates part not understood: {part!r}")
            continue
        out.append({"days": m[1], "from": int(m[2]) * 60 + int(m[3]), "amount": int(float(m[4]))})
    return sorted(out, key=lambda x: x["from"])


WEEKEND_DAYS = {"": None, "sat-sun": [6, 0], "fri-sun": [5, 6, 0]}  # 0 = Sunday, as in JavaScript


def apply_rates(courses):
    """data/capital-region-rates.csv: published rates and season dates, filled in by hand.

    A row counts once any of weekday, weekend or twilight is filled. Rates need
    source_url (the course's own rates page) and checked (YYYY-MM-DD).
    time_rates: prices that change during the day (see parse_time_rates); leave blank when the
    course doesn't post a start time, and the app shows no time-of-day price.
    weekend_days: blank for Saturday-Sunday, or "fri-sun" for courses whose weekend rate starts Friday.
    """
    path = os.path.join(DATA, "capital-region-rates.csv")
    by_id = {c["id"]: c for c in courses}
    n = 0
    if os.path.exists(path):
        for r in csv.DictReader(open(path)):
            c = by_id.get(r["id"])
            if not c:
                print("capital-region-rates.csv: unknown id", r["id"])
                continue
            if r.get("season_opens") or r.get("season_closes"):
                opens, closes, _ = c["season"].values()
                c["season"] = {"opens": r["season_opens"] or opens, "closes": r["season_closes"] or closes,
                               "confirmed": True}
            fees = {k: int(float(r[k])) for k in ("weekday", "weekend", "twilight") if r.get(k)}
            if not fees:
                continue
            if not (r.get("source_url") and r.get("checked")):
                print(f"capital-region-rates.csv: {r['id']} has prices but no source_url or checked date; skipped")
                continue
            amounts = list(fees.values())
            host = re.sub(r"^https?://(www\.)?", "", r["source_url"]).split("/")[0]
            c["price"] = {
                "kind": "posted", "low": min(amounts), "high": max(amounts),
                "weekday": fees.get("weekday"), "weekend": fees.get("weekend"), "twilight": fees.get("twilight"),
                "cartIncluded": cart_flag(r.get("cart_included")),
                "cartFee": int(float(r["cart_fee"])) if r.get("cart_fee") else None,
                "changes": parse_time_rates(r.get("time_rates"), r["id"]),
                "weekendDays": WEEKEND_DAYS.get((r.get("weekend_days") or "").strip().lower()),
                "source": host, "sourceUrl": r["source_url"], "checked": r["checked"],
            }
            n += 1
    return n


def apply_overrides(courses):
    """data/overrides.csv: columns id, field, value. Dotted fields reach into price, e.g. price.weekday."""
    path = os.path.join(DATA, "overrides.csv")
    if not os.path.exists(path):
        return 0
    by_id = {c["id"]: c for c in courses}
    n = 0
    for r in csv.DictReader(open(path)):
        c = by_id.get(r["id"])
        if not c:
            print("overrides.csv: unknown id", r["id"])
            continue
        value = r["value"]
        if re.fullmatch(r"-?\d+(\.\d+)?", value):
            value = float(value) if "." in value else int(value)
        elif value == "":
            value = None
        target, key = (c["price"], r["field"][6:]) if r["field"].startswith("price.") else (c, r["field"])
        target[key] = value
        n += 1
    return n


def main():
    builders = {"phoenix": build_phoenix, "capital-region": build_capital_region}
    courses = [c for region in REGIONS for c in builders[region]()]
    for c in courses:
        opens, closes = DEFAULT_SEASON[c["region"]]
        c["season"] = {"opens": opens, "closes": closes, "confirmed": False}
        if c["price"]["kind"] == "estimate":  # estimates are never shown
            c["price"] = {"kind": None, "low": None, "high": None, "weekday": None, "weekend": None,
                          "twilight": None, "source": None, "sourceUrl": None, "checked": None}
    ids = [c["id"] for c in courses]
    dupes = {i for i in ids if ids.count(i) > 1}
    assert not dupes, f"duplicate ids: {dupes}"
    add_golfnow_links(courses)
    n_coords = apply_coords(courses)
    n_og = apply_opengolf(courses)
    n_rates = apply_rates(courses)
    n_place = apply_place_ids(courses)
    n_over = apply_overrides(courses)
    missing = [c["name"] for c in courses if c["lat"] is None]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(courses, f, indent=1)
    for region in REGIONS:
        rs = [c for c in courses if c["region"] == region]
        print(f"{region}: {len(rs)} courses, {sum(1 for c in rs if c['bookingUrl'])} with booking links, "
              f"{sum(1 for c in rs if c['price']['kind'] == 'posted')} with posted prices")
    print(f"{n_rates} courses with published rates, {n_coords} OSM coordinates, {n_place} Google place IDs, {n_og} scorecards, {n_over} overrides applied")
    if missing:
        print("No coordinates:", missing)
    print("Wrote", os.path.relpath(OUT, ROOT))


if __name__ == "__main__":
    main()
