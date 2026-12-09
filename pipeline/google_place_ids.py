"""
Find each course's Google place ID. Google lets us store place IDs (not its photos,
reviews or ratings), and with an ID the app can load a course's photos cheaply.

Run it in Google Cloud Shell (console.cloud.google.com, the >_ button), where you're
already signed in, so no API key is needed:

  python3 <(curl -sL https://raw.githubusercontent.com/nhunzi/tee-time-hub/claude/optimistic-ride-vkm7su/pipeline/google_place_ids.py)

It prints a CSV: id,place_id,google_name,google_address,km_off
km_off is how far Google's match is from our pin (town centres for now), to spot a
wrong match. Save the output as data/place_ids.csv (or paste it to Claude), then run
python3 pipeline/build_courses.py.

Cost: one Text Search per course (41 for the Capital Region), inside Google's free monthly allowance.
"""
import csv
import json
import math
import subprocess
import sys
import urllib.request

COURSES_URL = "https://raw.githubusercontent.com/nhunzi/tee-time-hub/main/web/data/courses.json"
SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"


def km_between(lat1, lng1, lat2, lng2):
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))


def search(course, token, project):
    body = {
        "textQuery": f"{course['name']} golf, {course['city']}, {course['state']}",
        "locationBias": {"circle": {"center": {"latitude": course["lat"], "longitude": course["lng"]}, "radius": 30000.0}},
        "maxResultCount": 1,
    }
    req = urllib.request.Request(
        SEARCH_URL,
        data=json.dumps(body).encode(),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
            "X-Goog-User-Project": project,
            "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location",
        },
    )
    places = json.load(urllib.request.urlopen(req, timeout=20)).get("places", [])
    return places[0] if places else None


def main():
    token = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()
    project = subprocess.check_output(["gcloud", "config", "get-value", "project"], text=True, stderr=subprocess.DEVNULL).strip()
    courses = json.load(urllib.request.urlopen(COURSES_URL, timeout=20))
    out = csv.writer(sys.stdout)
    out.writerow(["id", "place_id", "google_name", "google_address", "km_off"])
    for c in courses:
        if c.get("lat") is None:
            continue
        try:
            p = search(c, token, project)
        except Exception as e:  # keep going; report the course
            print(f"{c['id']}: {e}", file=sys.stderr)
            continue
        if not p:
            out.writerow([c["id"], "", "", "", ""])
            continue
        loc = p.get("location", {})
        km = km_between(c["lat"], c["lng"], loc.get("latitude", c["lat"]), loc.get("longitude", c["lng"]))
        out.writerow([c["id"], p["id"], p.get("displayName", {}).get("text", ""), p.get("formattedAddress", ""), f"{km:.1f}"])


if __name__ == "__main__":
    main()
