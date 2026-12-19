// Search: read filters from the URL, filter courses, attach drive time, price and
// weather, then order them. No score is ever shown; Recommended is just an order.
import { bookAction, coursesIn, priceFor, type Course } from "./courses.ts";
import type { TeeTime } from "./providers.ts";
import { nowMinuteIn, openForSamples, sampleSheet, sampleTeeTimesOn, withSamplePrice } from "./sampleTeeTimes.ts";
import { addDays, inWindows, readRange, rangeWindows, todayIn, type Range, type TimeWindow, autoWhen, hourIn, ANY_TIME } from "./dates.ts";
import { getRegion, type Origin, type Region } from "./regions.ts";
import { driveMinutes } from "./drive.ts";
import { difficulty } from "./difficulty.ts";
import { getForecast, weatherFor, weatherPenalty, type Day, type Hour, type WindowWeather } from "./weather.ts";

export type Sort = "recommended" | "price" | "distance" | "earliest";
const SORT_KEYS: Sort[] = ["recommended", "price", "distance", "earliest"];

export type Filters = {
  region: Region;
  origin: Origin | null; // where drive times start; null = not set, so no drive times
  date: string;
  range: Range; // tee time hours, e.g. 2pm to 6pm
  window: TimeWindow; // first window the range touches (for tap counts)
  windows: TimeWindow[]; // windows the range touches (twilight rate, tee sheet groups)
  players: number;
  maxPrice: number | null;
  holes: 9 | 18 | null;
  maxDrive: number | null;
  level: "easy" | "hard" | null; // beginner-friendly, or challenging and up
  dry: boolean; // only courses with under 30% rain in the picked hours
  avail: boolean; // only courses with a tee time open for this group
  full: boolean; // also list courses that are full at your time, greyed, in their ranked spot
  sort: Sort;
  courses: string[] | null; // only these courses (weekly picks for a golfer's own list); null = all
};

type Params = Record<string, string | string[] | undefined>;

function one(p: Params, k: string): string | undefined {
  const v = p[k];
  return Array.isArray(v) ? v[0] : v;
}

function num(v: string | undefined): number | null {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : null;
}

// The start saved on this device (the "start" cookie, set by the search form and the
// start picker): "o:<town key>" or "ll:<lat>,<lng>". Used when the URL doesn't say.
export const START_COOKIE = "start";
function savedStart(region: Region, saved: string | null | undefined): Origin | null {
  if (!saved) return null;
  if (saved.startsWith("o:")) return region.origins.find((o) => o.key === saved.slice(2)) ?? null;
  const m = saved.match(/^ll:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
  return m ? { key: "here", label: "your location", lat: Number(m[1]), lng: Number(m[2]) } : null;
}

// Where drive times start: the URL first (a search carries it), else the start saved on
// this device, else none. Never a made-up default.
export function readFilters(p: Params, saved?: string | null): Filters {
  const region = getRegion(one(p, "r"));
  const lat = num(one(p, "lat"));
  const lng = Number(one(p, "lng"));
  const origin: Origin | null =
    lat && Number.isFinite(lng) && one(p, "lng")
      ? { key: "here", label: "your location", lat, lng }
      : region.origins.find((o) => o.key === one(p, "o")) ?? savedStart(region, saved);
  const today = todayIn(region.timeZone);
  const d = one(p, "d");
  const auto = autoWhen(today, hourIn(region.timeZone));
  const validD = d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today && d <= addDays(today, 13) ? d : null;
  const date = validD ?? auto.date;
  const h = one(p, "h");
  const sort = one(p, "sort");
  const range = readRange(one(p, "t")) ?? (validD && validD !== auto.date ? ANY_TIME : auto.range);
  const windows = rangeWindows(range);
  return {
    region,
    origin,
    date,
    range,
    window: windows[0],
    windows,
    players: Math.min(Math.max(num(one(p, "p")) ?? 2, 1), 4),
    maxPrice: num(one(p, "max")),
    holes: h === "9" ? 9 : h === "18" ? 18 : null,
    maxDrive: num(one(p, "drive")),
    level: one(p, "lv") === "easy" ? "easy" : one(p, "lv") === "hard" ? "hard" : null,
    dry: one(p, "dry") === "1",
    avail: one(p, "avail") === "1",
    full: one(p, "full") === "1",
    sort: SORT_KEYS.includes(sort as Sort) ? (sort as Sort) : "recommended",
    courses: one(p, "c") ? one(p, "c")!.split(",").filter(Boolean).slice(0, 10) : null,
  };
}

export function filtersToQuery(f: Filters, change: Partial<Record<string, string | null>> = {}): string {
  const q: Record<string, string | null> = {
    r: f.region.key,
    o: f.origin && f.origin.key !== "here" ? f.origin.key : null,
    lat: f.origin?.key === "here" ? f.origin.lat.toFixed(3) : null,
    lng: f.origin?.key === "here" ? f.origin.lng.toFixed(3) : null,
    d: f.date,
    t: `${f.range.from}-${f.range.to}`,
    p: String(f.players),
    max: f.maxPrice ? String(f.maxPrice) : null,
    h: f.holes ? String(f.holes) : null,
    drive: f.maxDrive ? String(f.maxDrive) : null,
    lv: f.level,
    dry: f.dry ? "1" : null,
    avail: f.avail ? "1" : null,
    full: f.full ? "1" : null,
    sort: f.sort === "recommended" ? null : f.sort,
    c: f.courses?.length ? f.courses.join(",") : null,
    ...change,
  };
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v) s.set(k, v);
  return s.toString();
}

function levelOk(c: Course, want: Filters["level"]): boolean {
  if (!want) return true;
  const lv = difficulty(c)?.level;
  return want === "easy" ? lv === "beginner" : lv === "challenging" || lv === "hard";
}

export type Result = {
  course: Course;
  open: boolean; // in season on the searched date
  drive: number | null; // minutes by road; null when no start is set or no route
  price: ReturnType<typeof priceFor>;
  weather: WindowWeather | null;
  hours: Hour[]; // forecast hours for the searched day at this course
  times: TeeTime[] | null; // open times in the window for this group; null = no tee sheet to show
  reason: string;
};

// Lower is better. Recommended ranks on what the card shows, in rough dollars:
//   the price on the card + $1 a minute of driving + up to $15 if its weather is worse than
//   the best course's (nearby courses share the day's weather, so this is only a tiebreak)
//   + $10 if you have to call to book, + $45 for a short course unless 9 holes was asked for,
//   + $60 if the course may be closed. Full courses are listed apart (or greyed in their spot), so no penalty.
// No hidden quality guesses: two courses at the same price and drive rank by weather.
function recommendedCost(r: Result, typicalPrice: number, wantsNine: boolean, bestWeather: number): number {
  const price = r.price.amount ?? typicalPrice + 10;
  const kind = bookAction(r.course).kind;
  const booking = kind === "book" ? 0 : kind === "call" ? 10 : 30;
  const short = !wantsNine && (r.course.holes < 18 || r.course.layout !== "regulation") ? 45 : 0;
  const status = r.course.status === "check" ? 60 : 0;
  const weather = Math.min(15, (weatherPenalty(r.weather) - bestWeather) * 0.5);
  // No start set: everyone's drive counts the same, so price and the rest decide.
  return price + (r.drive ?? 0) + weather + booking + short + status;
}

export async function search(f: Filters): Promise<{ results: Result[]; excluded: number; weatherLoaded: boolean; openCount: number; strip: Hour[]; days: Day[] }> {
  const all = coursesIn(f.region.key).filter((c) => !f.courses || f.courses.includes(c.id)).map(withSamplePrice);
  const today = todayIn(f.region.timeZone);
  const nowMinute = nowMinuteIn(f.region.timeZone);
  const samples = sampleTeeTimesOn();
  const drives = f.origin ? driveMinutes(f.region.key, f.origin.lat, f.origin.lng) : new Map<string, number | null>();
  let rows: Result[] = all.map((course) => {
    const open = openForSamples(course, f.date);
    const sheet = samples && open && course.bookingMethod === "online" && course.bookingUrl ? sampleSheet(course, f.date, today, nowMinute) : null;
    const times = sheet?.filter((t) => {
      const hour = Number(t.start.slice(11, 13));
      return inWindows(hour, f.range) && t.players >= f.players;
    }) ?? null;
    return { course, open, drive: f.origin ? drives.get(course.id) ?? null : null, price: priceFor(course, f.date, f.range), weather: null, hours: [], times, reason: "" };
  });
  rows = rows.filter(
    (r) =>
      (!f.holes || (f.holes === 9 ? r.course.holes === 9 : r.course.holes >= 18)) &&
      (!f.maxDrive || r.drive == null || r.drive <= f.maxDrive) &&
      levelOk(r.course, f.level) &&
      (!f.maxPrice || r.price.best == null || r.price.best <= f.maxPrice)
  );

  // Weather: one NWS lookup per ~5 km cell, shared by nearby courses.
  const cells = new Map<string, Promise<Awaited<ReturnType<typeof getForecast>>>>();
  const cellOf = (c: Course) => `${(Math.round(c.lat * 20) / 20).toFixed(2)},${(Math.round(c.lng * 20) / 20).toFixed(2)}`;
  for (const r of rows) {
    const key = cellOf(r.course);
    if (!cells.has(key)) {
      const [la, ln] = key.split(",").map(Number);
      cells.set(key, getForecast(la, ln));
    }
  }
  const forecasts = new Map<string, Awaited<ReturnType<typeof getForecast>>>();
  const [originForecast] = await Promise.all([
    getForecast(f.origin?.lat ?? f.region.centre.lat, f.origin?.lng ?? f.region.centre.lng),
    ...[...cells].map(async ([k, p]) => forecasts.set(k, await p)),
  ]);
  for (const r of rows) {
    const fc = forecasts.get(cellOf(r.course)) ?? null;
    r.weather = weatherFor(fc, f.date, f.range);
    r.hours = fc?.hours.filter((h) => h.date === f.date) ?? [];
  }
  if (f.dry) rows = rows.filter((r) => !r.weather || r.weather.rain < 30);
  if (f.avail) rows = rows.filter((r) => r.times && r.times.length > 0);
  const strip = originForecast?.hours.filter((h) => h.date === f.date && h.hour >= 6 && h.hour <= 19) ?? [];

  const priced = rows.map((r) => r.price.best).filter((n): n is number => n != null).sort((a, b) => a - b);
  const typical = priced[Math.floor(priced.length / 2)] ?? 60;
  const bestWeather = Math.min(...rows.map((r) => weatherPenalty(r.weather)));
  const by: Record<Sort, (a: Result, b: Result) => number> = {
    recommended: (a, b) => recommendedCost(a, typical, f.holes === 9, bestWeather) - recommendedCost(b, typical, f.holes === 9, bestWeather),
    // Lowest price uses the card's headline: the price at the start of your hours.
    price: (a, b) => (a.price.amount ?? 9999) - (b.price.amount ?? 9999) || (a.drive ?? 999) - (b.drive ?? 999),
    distance: (a, b) => (a.drive ?? 999) - (b.drive ?? 999),
    earliest: (a, b) => firstTime(a).localeCompare(firstTime(b)) || (a.drive ?? 999) - (b.drive ?? 999),
  };
  rows.sort((a, b) => Number(b.open) - Number(a.open) || by[f.sort](a, b)); // closed courses last
  addReasons(rows);
  return { results: rows, excluded: all.length - rows.length, weatherLoaded: rows.some((r) => r.weather), openCount: rows.filter((r) => r.open).length, strip, days: originForecast?.days ?? [] };
}

// Courses with no tee times go last in Earliest.
const firstTime = (r: Result) => r.times?.[0]?.start ?? "~";

// A short plain reason per row, only for what the card doesn't already say:
// the cheapest course, a nearly full sheet, a course that may be closed.
function addReasons(rows: Result[]) {
  const open = rows.filter((r) => r.open);
  const prices = open.map((r) => r.price.amount).filter((n): n is number => n != null);
  const minPrice = Math.min(...prices);
  for (const r of rows) {
    if (!r.open) continue;
    const bits: string[] = [];
    if (r.times && r.times.length > 0 && r.times.length <= 3) bits.push(`Only ${r.times.length} time${r.times.length > 1 ? "s" : ""} left`);
    if (r.price.amount != null && r.price.amount === minPrice) bits.push("Lowest price");
    if (r.course.status === "check") bits.push("May be closed, call first");
    r.reason = bits.slice(0, 2).join(" · ");
  }
}
