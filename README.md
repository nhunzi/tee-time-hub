# Tee Time Hub

Find the right round of golf near you. Ranks courses by price, quality, weather and conditions, with plain-English search ("under $60, 4 players, Saturday afternoon"), then sends you to the course's booking page.

Pilot market: Phoenix metro (137 public, resort and semi-private courses).

## v1 app (Next.js, in `web/`)

| Path | What it is |
|---|---|
| `web/app/page.tsx` | Search screen (landing page) |
| `web/app/results/page.tsx` | Results: list or plot, sorted Recommended / cheapest / closest / best weather |
| `web/app/course/[id]/page.tsx` | Course page: rates with source, hourly weather, booking |
| `web/app/api/parse/route.ts` | Plain-English search ("3 of us after 4 Saturday") to form fields |
| `web/lib/search.ts` | Filtering and ordering. The Recommended order is explained at `recommendedCost` |
| `web/lib/weather.ts` | National Weather Service forecasts, cached an hour |
| `web/lib/providers.ts` | Plug-in point for live tee time feeds (none connected) |
| `web/data/courses.json` | Generated course file. Don't edit; run the pipeline |
| `pipeline/build_courses.py` | Builds `web/data/courses.json` from `data/` |
| `pipeline/osm_coords.py` | Real coordinates from OpenStreetMap course outlines into `data/coords.csv` |
| `data/capital-region-rates.csv` | Rates and season dates you fill in from course websites |
| `pipeline/sql/book_taps.sql` | Table for Book/Call tap counts. Run once in the database |

```bash
python3 pipeline/osm_coords.py      # optional: real coordinates
python3 pipeline/build_courses.py   # rebuild the course file
cd web && npm install && npm run dev   # http://localhost:3000
npm test                               # parser tests
```

Rates go in `data/capital-region-rates.csv`: fill `weekday`, `weekend`, `twilight`, `cart_included` (yes/no), `source_url` (the course's rates page) and `checked` (YYYY-MM-DD), plus `season_opens` / `season_closes` (MM-DD) if the course publishes them. Rows with prices but no source are skipped. Then rerun `build_courses.py`.

Other corrections go in `data/overrides.csv` (columns `id,field,value`, e.g. `encanto-golf-course,price.twilight,40`).

## Legacy site layout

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
