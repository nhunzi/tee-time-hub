# Tee Time Hub

One place to find the right round of golf in New York's Capital Region. A golfer says "let's play Saturday" and in under 30 seconds gets a short list of where to play and a button to book. That is the one job of v1.

**Mission (Dec 2026):** be the local, honest place Capital Region golfers check to decide where to play, and earn from the courses by helping them reach golfers (marketing, deals, events), not by fees on golfers. Live tee times come later, through course consent. Phoenix is paused: its data stays in `data/` but the app doesn't serve it.

The owner is Nick, a data scientist (Python, Postgres/SQL). He does very little coding himself: Claude builds, Nick reviews the product on preview links and owns the data layer. Keep code readable for him.

## Working with Nick

- Fast, direct answers. Honest assessments, including weak points.
- Ship rough versions and get them in front of him; he tends toward perfectionism.
- Send a screenshot (or preview link) of every screen before it ships. He critiques design.
- Ask before decisions that are expensive to undo; otherwise make the call and say what you decided.
- SQL: simple and readable, `expr as NAME` with a single space, no aligned padding.

## Product rules (non-negotiable)

- **No scraping.** Never read booking pages, tee sheets or third-party sites without permission. Live tee times come only from official APIs or a course's written consent. Link out to the course's booking page otherwise.
- **No arbitrary scores.** No numeric score anywhere in the UI. Default sort is "Recommended" (like booking sites), plus cheapest, closest, best weather. An optional short plain reason on cards is fine ("Lowest price for 2pm · calm wind").
- **Don't look like AI.** No purple gradients, emoji icons, generic rounded-card grids or vague copy. Real course photography and satellite maps lead. Borrow golf's own design language (yardage book, scorecard): dense, useful, restrained. One distinctive typeface. Short, specific copy.
- **Look: "Fairway" (Dec 2026).** Light page (#f6f8f4), dark green ink (#13261a), one fairway green (#1f7a3e) for everything tappable, 10px corners. Bricolage Grotesque for names and headlines, Public Sans for the rest. Tokens live at the top of `web/app/globals.css`.
- **Region-agnostic code, one region served.** Nothing hard-coded to one city, but v1 serves only the Capital Region of New York.
- **Accurate data or say so. No estimates.** Prices come only from a course's own published rates, with source and date checked. A course without them shows "Rates not posted". Closed-for-season courses say so.
- **Sample tee times are for demos only.** `web/lib/sampleTeeTimes.ts` makes up a week of tee times when `SAMPLE_TEE_TIMES=1`. Sample tee times and prices are not labeled on screen (Nick, Dec 2026: the site is not public yet). Turning samples off removes all of them, so nothing made up reaches a real launch. While Nick is showing the site to people (Dec 2026), they are on in Production too, by his decision; turn them off in Production (Vercel env var) before any real launch or promotion.
- **Rankings are never for sale.** Paid features are labeled and shown apart from the list; they never change the Recommended order.

## Known problems to fix before launch

- **Drive times are still an estimate** (straight line x 1.3 at 38 mph). Nick chose to keep showing it (Dec 19) until the real road table from `pipeline/drive_times.py` lands; `web/lib/drive.ts` switches over automatically once `web/data/drive/capital-region.json` exists. See TODO.md.

- **Google cost per search is unacceptable (Nick, Dec 2026).** Results cards load a Google photo and rating for every card shown (10 at a time, more on "Show more"). At Google's list prices that is about 2.7 cents a card (rating = Place Details Enterprise, $20 per 1,000; photo = $7 per 1,000), so about 25-30 cents per search once the free 1,000 a month runs out. Nowhere near realistic. Accepted only while the site is in friends-testing. Before any launch or promotion, cut it to a few cents per search or less: no Google ratings on result cards, Google photos on the top few cards at most, and course-supplied photos (free to store) as the real fix. Google content stays on the course page.

## Stack

- Next.js (App Router, TypeScript) on Vercel. Server routes hold API keys, the weather cache and future tee time feeds. React so the app can move to React Native for iOS later.
- Course data: JSON files in the repo for now; hosted Postgres (Supabase or Neon) when it outgrows files.
- Data pipeline (geocoding, prices, booking systems): Python scripts in a `pipeline/` folder that Nick can read and run.
- Vercel builds a preview URL for every push; Nick reviews there, mostly on his phone.

## v1 screens

1. **Search / landing.** The landing page is the search: a headline like "Where should we play today?", then location, date, time window (morning, midday, afternoon, twilight), players, max price, 9/18, max drive time. An optional plain-English box ("cheap but nice, 3 of us, after 4 Saturday") fills the same filters and shows what it understood as editable chips. An LLM parses the sentence on the server; a rule-based parser is the fallback.
2. **Results.** Sorted list with course photo, "from $X" price, drive time, weather at the tee time, Google rating, Book (or Call for phone-only courses). No map view (removed Dec 2026: drive time already answers "how far", and locals know where courses are); the satellite map lives on the course page.
3. **Course page.** Photos, satellite map, rates with source and date, hourly weather for the day plus a forecast, Google rating and up to 5 reviews, holes/par/type, booking system, address and directions, Book or Call.

## Data sources

| Need | Source | Notes |
|---|---|---|
| Weather | National Weather Service API (api.weather.gov) | Public domain, free for commercial use, US-only, ~7-day hourly. Two calls per location (`/points` then forecast); send a User-Agent. Server fetches per course about hourly and caches. Open-Meteo as fallback only while the app is non-commercial (its free tier is non-commercial only). |
| Maps | Google Maps (Maps JavaScript API) | Required because we show Google Places content. Satellite view of courses is a key visual. |
| Photos, rating, reviews | Google Places API (New) | Up to 5 reviews per place; show the author's name next to each review. Don't cache or store Places content (place_id may be stored), so load it live on course pages. Requires public Terms of Use and Privacy Policy pages that reference Google's terms; show Google attribution. |
| Prices | Each course's own website, collected by hand or by the pipeline from pages courses publish | Weekday, weekend, twilight, with source URL and date checked. |
| Live tee times | Not yet | Build a provider interface keyed by course (`gnFacility` for GolfNow, later course-consent feeds and Lightspeed) so adding a source is a plug-in, not a rewrite. Nothing connected in v1. |

API keys go in Vercel environment variables, never in the repo (the repo is public).

## Data in this repo

- `data/phoenix-courses.json` / `.csv`: 147 Phoenix-area courses (137 non-private). Coordinates and prices are estimates and must be replaced with geocoded locations and real published rates. Booking system verified only for the City of Phoenix munis (TeeItUp, GolfNow's engine), Papago (Quick18) and GCU (foreUP); the rest are unknown. Some GolfNow facility IDs are filled in.
- `data/capital-region-courses.csv`: 56 Capital Region courses (41 public) with booking systems and booking URLs mostly verified. Coordinates are town centres until `pipeline/osm_coords.py` runs.
- `data/capital-region-rates.csv`: published rates and season dates, filled by hand from course websites. The only source of prices. Cards show one format: the price at the searched time, then a cart line ("+$20 cart", "Cart included", "Cart not posted"). `time_rates` holds prices that change during the day ("weekend 12:00 50; all 14:00 35"); blank means the course posts no start time, and nothing time-based is shown. `weekend_days` is "fri-sun" for courses whose weekend rate starts Friday.
- Private clubs are excluded from search.

## Legacy site

`index.html` at the repo root, built by `src/build.py`, is the old single-file MVP served by GitHub Pages at https://nhunzi.github.io/tee-time-hub/. Leave it working until v1 replaces it. When the Next.js app is pushed, the Vercel project's Framework Preset (and Root Directory, if the app lives in a subfolder) needs switching to Next.js; tell Nick exactly what to click.

## Not in v1

Accounts, saved courses, alerts, crowding estimates, more regions. (Book-tap counting is in: course id, action and search only, no personal data, in the `book_taps` table.)

## Suggested order

1. Course data first: geocode, Google place_id, published rates, booking links and systems for every public course in both regions. Everything depends on it.
2. Next.js skeleton deployed to Vercel with the search screen.
3. Results and ranking, weather, maps.
4. Course pages with Places photos and reviews.
5. Plain-English search.

Tell Nick when you need the Google Cloud API key (Maps + Places) and walk him through creating it.
