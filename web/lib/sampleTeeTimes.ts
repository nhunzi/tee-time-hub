// SAMPLE tee times for testing the product. NOT REAL DATA.
//
// Turned on only when the environment variable SAMPLE_TEE_TIMES=1 (set on Vercel
// Preview, never Production). Every screen that shows these says they're samples.
// Real tee times will come from course-consent feeds through the same provider
// interface, so the screens built on this keep working when real data arrives.
//
// How availability is made up, per slot:
//   chance a slot is taken = course demand + weekend + time of day + how soon + noise
// so busy courses, weekends, prime mornings and the next day or two fill up first.
// See sampleSheet for what else makes a sheet look real (intervals, sunset, blocks).
// The numbers are fixed by course, date and time (seeded), so a reload shows the same sheet.
import { inSeason, type Course, type Price } from "./courses.ts";
import { isWeekend } from "./dates.ts";
import type { TeeTime } from "./providers.ts";
import { sunTimes } from "./sun.ts";

export function sampleTeeTimesOn(): boolean {
  return process.env.SAMPLE_TEE_TIMES === "1";
}

// How busy each course is, 0 to 1. A made-up guess for samples only: well-known
// and highly rated courses are busier. Courses not listed get 0.35.
const DEMAND: Record<string, number> = {
  "saratoga-national": 0.75,
  "saratoga-spa-state-park-championship-par-29": 0.7,
  "van-patten-golf-club": 0.65,
  "schenectady-municipal": 0.65,
  "town-of-colonie-golf-course": 0.6,
  "hiland-park-country-club": 0.6,
  "saratoga-lake-golf-club": 0.55,
  "eagle-crest-golf-club": 0.55,
  "fairways-of-halfmoon": 0.5,
  "orchard-creek": 0.5,
  "western-turnpike": 0.5,
  "airway-meadows": 0.45,
  "stadium-golf-club": 0.45,
  "frear-park": 0.4,
  "burden-lake-country-club": 0.4,
  "brookhaven-golf-course": 0.35,
  "fox-run-golf-club": 0.3,
  "sycamore-country-club": 0.3,
  "hales-mills-country-club": 0.3,
  "amsterdam-municipal": 0.3,
  "cobleskill-golf-cc": 0.25,
  "mechanicville-golf-club": 0.25,
  "holland-meadows": 0.2,
  "mill-road-acres": 0.2,
};

// Small deterministic random number in [0, 1) from a string.
function rand(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// How full a slot is likely to be by time of day. Weekend mornings sell out first;
// mid-afternoon is quiet; the twilight rate brings a small late rush.
function timeOfDay(minute: number, weekend: boolean): number {
  const h = minute / 60;
  if (weekend) {
    if (h < 7) return 0.05;
    if (h < 10.5) return 0.32;
    if (h < 13) return 0.15;
    if (h < 15) return -0.05;
    if (h < 16.5) return 0.05;
    return -0.15;
  }
  if (h < 7.5) return 0.12; // retirees and the before-work crowd
  if (h < 10) return 0.05;
  if (h < 15) return -0.12;
  if (h < 17) return 0.08; // after work
  return -0.1;
}

function clamp(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function hhmm(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

// Minutes after midnight, in the region's clock, of the last time a course sells:
// about 2 hours before sunset for 18 holes (most twilight players don't finish), 1 hour for 9.
function lastStartMinute(c: Course, date: string, holes: 9 | 18): number {
  const s = sunTimes(date, c.lat, c.lng);
  if (!s) return 18 * 60;
  const t = new Date(s.sunset.getTime() - (holes === 18 ? 120 : 60) * 60000);
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).format(t).split(":").map(Number);
  return Math.min((h % 24) * 60 + m, 18 * 60 + 30);
}

// The full sample tee sheet for one course and day: every slot with its open spots
// (including slots that are full, with 0 open). What makes it look like a real sheet:
//   - each course has its own first tee time and interval (8 to 12 minutes)
//   - the last time is set by sunset, so short winter days have short sheets
//   - some blocks are not bookable at all: weekend-morning regulars at busy courses,
//     a weekday evening league at some courses, the odd outing
//   - most taken slots are foursomes; open slots are often just 1 or 2 spots
export function sampleSheet(c: Course, date: string, today: string, nowMinute: number): TeeTime[] {
  if (c.bookingMethod !== "online" || !c.bookingUrl) return []; // phone and walk-on courses have no online sheet
  const nine = c.holes < 18;
  const weekend = isWeekend(date);
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
  const gap = [8, 9, 10, 10, 12][Math.floor(rand(`${c.id}|gap`) * 5)];
  const firstBase = weekend ? 6 * 60 + 30 : 7 * 60;
  const first = firstBase + [0, 0, 15, 30][Math.floor(rand(`${c.id}|first`) * 4)]; // 6:30, 6:45, 7:00...
  const last = lastStartMinute(c, date, nine ? 9 : 18);
  const daysAhead = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  const soon = 0.12 - 0.04 * Math.min(daysAhead, 6); // the next day or two are fuller than next week
  const demand = DEMAND[c.id] ?? 0.35;
  const dayMood = (rand(`${c.id}|${date}`) - 0.5) * 0.16; // some days are just busier

  // Blocks of the sheet that aren't for sale online.
  const blocks: [number, number][] = [];
  if (weekend && demand >= 0.5 && rand(`${c.id}|regulars`) < 0.6) blocks.push([7 * 60, 8 * 60 + 30]);
  if (!weekend && dow >= 2 && dow <= 4 && rand(`${c.id}|league|${dow}`) < 0.35) blocks.push([16 * 60 + 15, 17 * 60 + 45]);
  if (rand(`${c.id}|${date}|outing`) < 0.05) blocks.push([weekend ? 12 * 60 : 11 * 60, weekend ? 14 * 60 : 13 * 60 + 30]);
  const blocked = (m: number) => blocks.some(([s, e]) => m >= s && m < e);

  const p = c.price;
  const out: TeeTime[] = [];
  for (let m = first; m <= last; m += gap) {
    if (date === today && m < nowMinute + 20) continue; // already gone
    if (blocked(m)) continue;
    const taken = clamp(demand + (weekend ? 0.2 : 0.03) + timeOfDay(m, weekend) + soon + dayMood + (rand(`${c.id}|${date}|${m}`) - 0.5) * 0.35);
    const r = rand(`${c.id}|${date}|${m}|n`);
    // Taken slots: mostly full foursomes; the rest leave 1 or 2 spots (singles fill these).
    const booked = r < taken * 0.8 ? 4 : r < taken ? 2 + Math.floor(rand(`${c.id}|${date}|${m}|k`) * 2) : rand(`${c.id}|${date}|${m}|e`) < 0.3 ? 1 + Math.floor(rand(`${c.id}|${date}|${m}|j`) * 2) : 0;
    const twilight = m >= 15 * 60 && p.twilight != null;
    const price = p.kind ? (twilight ? p.twilight : weekend ? p.weekend : p.weekday) ?? p.low : null;
    out.push({ start: `${date}T${hhmm(m)}`, players: 4 - booked, holes: nine ? 9 : 18, price, bookUrl: c.bookingUrl });
  }
  return out;
}

export function nowMinuteIn(timeZone: string, now = new Date()): number {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(now).split(":").map(Number);
  return (h % 24) * 60 + m;
}

// Samples pretend every course is open (it's winter upstate), so the screens can be tested.
export function openForSamples(c: Course, date: string): boolean {
  return sampleTeeTimesOn() ? c.status === "open" : inSeason(c, date);
}

// A made-up price for courses that haven't posted rates, so the Preview looks complete.
// Busier courses cost more; executive and 9-hole courses less; weekends a little more,
// twilight about 30% off. Courses with posted rates keep their real prices.
export function samplePrice(c: Course): Price {
  const demand = DEMAND[c.id] ?? 0.35;
  let weekday = 22 + demand * 65;
  if (c.layout !== "regulation") weekday *= 0.65;
  if (c.holes < 18) weekday *= 0.6;
  weekday = Math.round(weekday);
  const weekend = weekday + (demand >= 0.6 ? 10 : 6);
  const twilight = Math.round(weekday * 0.7);
  return { kind: "sample", low: twilight, high: weekend, weekday, weekend, twilight, source: null, sourceUrl: null, checked: null };
}

// The course with a sample price filled in, when samples are on and it has no posted rates.
export function withSamplePrice(c: Course): Course {
  return sampleTeeTimesOn() && c.price.kind !== "posted" ? { ...c, price: samplePrice(c) } : c;
}
