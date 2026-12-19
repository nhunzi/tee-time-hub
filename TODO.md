# To-do

Nick's running list. Newest decisions first in each section. Updated Dec 18, 2026.

## Waiting on Nick

- [ ] **Rates: fill the gaps.** Cart fee for the 10 walking courses that don't post one (shows "Cart not posted"), and for Fairways, Fox Run and Amsterdam (cart included, fee unknown). Twilight start times for Saratoga National ($140) and Amsterdam ($32). Pioneer Hills' "$25 after 5pm" needs the hole count before it goes in `time_rates`.

- [ ] **Twilio texting (reminder set for Dec 19, 6pm ET).** Upgrade the Twilio account, buy a toll-free number (~$2/mo), have Claude put the text signup live, then submit toll-free verification yourself (1–3 weeks to approve).
- [ ] **Decide:** sign-in codes through Twilio Verify (works right away on a paid account, ~5¢ a code) or wait for verification.
- [x] Preview test mode for texts is ON (Dec 18): codes show on screen, texts land in the Test outbox on /alerts. Never on in Production.
- [ ] **Google budget alert.** Google Cloud console → Billing → Budgets & alerts → $10 budget, email at 50/90/100%.
- [ ] **foreUP** hasn't replied to the partner email. Follow up if nothing by early January.
- [ ] **Look at the alerts work on the preview** (My alerts, Watch for openings, Saturday text). Live since Dec 18; texts fail until Twilio is upgraded.

## Next up (Claude builds)

- [ ] **Real drive times (parked Dec 19).** Code is done and on the preview: `pipeline/drive_times.py` builds a road drive-time table from OpenStreetMap, and `web/lib/drive.ts` uses it automatically once `web/data/drive/capital-region.json` exists. Until then drive times are still the old rough estimate (straight line x 1.3 at 38 mph). Blocked on downloading the road map: the Overpass server was overloaded (502/504) on Nick's Mac, and this cloud environment's proxy drops OpenStreetMap downloads. Next try: re-run `python3 pipeline/drive_times.py capital-region` on a quiet day (downloaded tiles are kept), or switch the script to read Geofabrik's New York file instead of Overpass. When it lands: compare 10 routes with Google Maps, remove the estimate fallback in `drive.ts`, add the OpenStreetMap credit to the About page. Later: live traffic for same-day searches (Apple MapKit's free allowance looks best; check its terms), and a self-hosted routing server if we go national.

- [x] **Make alerts easier to find (on preview Dec 18):** "Watch for openings" in empty-slot notes, on full results cards and near the top of tee times; Alerts link in the header for everyone.
- [x] **Cut Google cost (preview Dec 18):** Google photos on the top 5 result cards only, no Google rating on cards, 3 photos on course pages instead of 6. About 12¢ per search and ~4¢ per course page after free tiers. Next step if needed: top 3.

## Course outreach

- [ ] **Photo permission email to all 41 public courses.** Ask to use 2–3 of their photos on their listing; we store them once, so photos cost nothing per search. Low-stakes first contact before asking about tee times. Claude writes the template, Nick sends from his own email.
- [ ] Check Wikimedia Commons for free-licence photos of local courses.
- [ ] Spring: take photos of courses yourself.
- [ ] One-pager for courses built around tee time alerts (golfers get texted the moment a slot opens; the booking still happens on the course's own page).
- [ ] Van Patten: pitch only once the pitch is sharp enough to defend.
- [ ] Ask courses for current rates and season dates (many websites took them down).

## Before any real launch or promotion

- [ ] Turn sample tee times **off** in Production (Vercel env var `SAMPLE_TEE_TIMES`). Back ON in Production since Dec 18 at Nick's request for demos.
- [ ] Google cost fix above shipped.
- [ ] Texting verified and live; test mode never on in Production.
- [ ] Schedule the openings check (`/api/watches/check`) once a real tee time feed exists.
- [ ] Rates: every course shows published rates with source and date, or "Rates not posted".

## Ideas parked

- Course-supplied photos as the long-term photo source.
- Region-by-region expansion once the Capital Region proves out.
- **Pace tag: quick, normal or slow round** (Nick, Dec 19). Golfers care whether it'll be slow, not the exact minutes. Build only once real tee sheets are connected (course consent or a booking platform): how full the sheet is, tee interval and outings are what make one course slower than another. Day, time and weather alone say nothing new. Show no tag when we don't know. Possible pitch to courses: "we show golfers when you're quiet." Background: no public per-course round-time data exists. Published averages: USGA/Three45 GPS study (40,460 rounds, 4:17 average), USGA GPS study (4:09). Tagmarshal has per-course data, but private (worth an email once we have traffic). Later, a "how long was your round?" text after a Book tap could calibrate it.
