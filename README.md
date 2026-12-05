# Tee Time Hub

Find the right round of golf near you. Ranks courses by price, quality, weather and conditions, with plain-English search ("under $60, 4 players, Saturday afternoon"), then sends you to the course's booking page.

Pilot market: Phoenix metro (137 public, resort and semi-private courses).

## Layout

| Path | What it is |
|---|---|
| `index.html` | The built site (single file, vanilla JS). This is what GitHub Pages serves. Don't edit it by hand. |
| `src/template.html` | Page source. Course data and the weather snapshot are injected at build time. |
| `src/courses.json` | Hand-checked overrides (verified prices, booking links, GolfNow IDs) for key courses. |
| `src/wx.json` | Baked weather snapshot, used when live Open-Meteo weather can't load. |
| `src/build.py` | Builds `index.html` from the template and the course data. |
| `data/phoenix-courses.json` / `.csv` | Phoenix course database. Coordinates and prices are estimates. |
| `data/capital-region-courses.csv` | Capital Region (NY) course database, with booking systems. |

## Build

```bash
cd src
python3 build.py ../data/phoenix-courses.json
```

Then commit `index.html`. Pages redeploys on push to `main`.

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

## Live tee times

`PROVIDERS.golfnow` in `src/template.html` is a stub keyed by GolfNow facility ID, waiting on GolfNow Affiliate API approval. Live data comes only from official APIs and course consent, never from reading booking pages without permission.

API keys never go in this repo. Once a feature needs one, it moves to a host with server-side secrets (Vercel or Netlify).
