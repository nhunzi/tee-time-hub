// Search: read filters from the URL, filter courses, attach drive time, price and
// weather, then order them. No score is ever shown; Recommended is just an order.
import { bookAction, coursesIn, priceFor, type Course } from "./courses.ts";
import type { TeeTime } from "./providers.ts";
import { nowMinuteIn, openForSamples, sampleSheet, sampleTeeTimesOn, withSamplePrice } from "./sampleTeeTimes.ts";
import { addDays, inWindows, readRange, rangeWindows, todayIn, type Range, type TimeWindow, autoWhen, hourIn, ANY_TIME } from "./dates.ts";
import { defaultOrigin, estimateDriveMinutes, getRegion, milesBetween, type Origin, type Region } from "./regions.ts";
import { difficulty } from "./difficulty.ts";
import { getForecast, weatherFor, weatherPenalty, type Hour, type WindowWeather } from "./weather.ts";

export type Sort = "recommended" | "price" | "distance" | "weather" | "earliest" | "latest" | "times" | "easiest" | "hardest";
const SORT_KEYS: Sort[] = ["recommended", "price", "distance", "weather", "earliest", "latest", "times", "easiest", "hardest"];

export type Filters = {
  region: Region;
  origin: Origin;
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
  sort: Sort;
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

export function readFilters(p: Params): Filters {
  const region = getRegion(one(p, "r"));
  const lat = num(one(p, "lat"));
  const lng = Number(one(p, "lng"));
  const origin: Origin =
    lat && Number.isFinite(lng) && one(p, "lng")
      ? { key: "here", label: "your location", lat, lng }
      : region.origins.find((o) => o.key === one(p, "o")) ?? defaultOrigin(region);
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
    sort: SORT_KEYS.includes(sort as Sort) ? (sort as Sort) : "recommended",
  };
}

export function filtersToQuery(f: Filters, change: Partial<Record<string, string | null>> = {}): string {
  const q: Record<string, string | null> = {
    r: f.region.key,
    o: f.origin.key === "here" ? null : f.origin.key,
    lat: f.origin.key === "here" ? f.origin.lat.toFixed(3) : null,
    lng: f.origin.key === "here" ? f.origin.lng.toFixed(3) : null,
    d: f.date,
    t: `${f.range.from}-${f.range.to}`,
    p: String(f.players),
    max: f.maxPrice ? String(f.maxPrice) : null,
    h: f.holes ? String(f.holes) : null,
    drive: f.maxDrive ? String(f.maxDrive) : null,
    lv: f.level,
    dry: f.dry ? "1" : null,
    avail: f.avail ? "1" : null,
    sort: f.sort === "recommended" ? null : f.sort,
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
  miles: number;
  drive: number;
  price: ReturnType<typeof priceFor>;
  weather: WindowWeather | null;
  hours: Hour[]; // forecast hours for the searched day at this course
  times: TeeTime[] | null; // open times in the window for this group; null = no tee sheet to show
  reason: string;
};

// Tier guess is only a tiebreaker-sized nudge, in dollars of value.
const TIER_VALUE = { Value: 0, Mid: 20, Premium: 45 } as const;

// Lower is better. Everything is in rough dollars so the trade-offs read plainly:
// a minute of driving is worth $1.20, a short course costs $45 of "value" unless
// the golfer asked for 9 holes, and a course you can't book online costs $10-30.
function recommendedCost(r: Result, typicalPrice: number, wantsNine: boolean): number {
  // Compare green fees: a price that includes a cart is ranked without it, using the
  // course's posted cart fee (or a typical $20 when only the total is posted).
  const cart = r.course.price.cartIncluded && r.price.best != null ? r.course.price.cartFee ?? 20 : 0;
  const price = (r.price.best ?? typicalPrice) - cart;
  const tier = r.course.tier ? TIER_VALUE[r.course.tier] : 10;
  const kind = bookAction(r.course).kind;
  const booking = kind === "book" ? 0 : kind === "call" ? 10 : 30;
  const short = !wantsNine && (r.course.holes < 18 || r.course.layout !== "regulation") ? 45 : 0;
  const status = r.course.status === "check" ? 60 : 0;
  const full = r.times && r.times.length === 0 ? 80 : 0; // a sheet with nothing open for this group
  return price + r.drive * 1.2 + weatherPenalty(r.weather) - tier + booking + short + status + full;
}

export async function search(f: Filters): Promise<{ results: Result[]; excluded: number; weatherLoaded: boolean; openCount: number; strip: Hour[] }> {
  const all = coursesIn(f.region.key).map(withSamplePrice);
  const today = todayIn(f.region.timeZone);
  const nowMinute = nowMinuteIn(f.region.timeZone);
  const samples = sampleTeeTimesOn();
  let rows: Result[] = all.map((course) => {
    const miles = milesBetween(f.origin.lat, f.origin.lng, course.lat, course.lng);
    const open = openForSamples(course, f.date);
    const sheet = samples && open && course.bookingMethod === "online" && course.bookingUrl ? sampleSheet(course, f.date, today, nowMinute) : null;
    const times = sheet?.filter((t) => {
      const hour = Number(t.start.slice(11, 13));
      return inWindows(hour, f.range) && t.players >= f.players;
    }) ?? null;
    return { course, open, miles, drive: estimateDriveMinutes(miles), price: priceFor(course, f.date, f.windows), weather: null, hours: [], times, reason: "" };
  });
  rows = rows.filter(
    (r) =>
      (!f.holes || (f.holes === 9 ? r.course.holes === 9 : r.course.holes >= 18)) &&
      (!f.maxDrive || r.drive <= f.maxDrive) &&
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
    getForecast(f.origin.lat, f.origin.lng),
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
  const by: Record<Sort, (a: Result, b: Result) => number> = {
    recommended: (a, b) => recommendedCost(a, typical, f.holes === 9) - recommendedCost(b, typical, f.holes === 9),
    price: (a, b) => (a.price.best ?? 9999) - (b.price.best ?? 9999) || a.drive - b.drive,
    distance: (a, b) => a.drive - b.drive,
    weather: (a, b) => weatherPenalty(a.weather) - weatherPenalty(b.weather) || a.drive - b.drive,
    earliest: (a, b) => firstTime(a).localeCompare(firstTime(b)) || a.drive - b.drive,
    latest: (a, b) => lastTime(b).localeCompare(lastTime(a)) || a.drive - b.drive,
    times: (a, b) => (b.times?.length ?? -1) - (a.times?.length ?? -1) || a.drive - b.drive,
    easiest: (a, b) => (slopeOf(a) ?? 999) - (slopeOf(b) ?? 999) || a.drive - b.drive,
    hardest: (a, b) => (slopeOf(b) ?? -1) - (slopeOf(a) ?? -1) || a.drive - b.drive,
  };
  rows.sort((a, b) => Number(b.open) - Number(a.open) || by[f.sort](a, b)); // closed courses last
  addReasons(rows);
  return { results: rows, excluded: all.length - rows.length, weatherLoaded: rows.some((r) => r.weather), openCount: rows.filter((r) => r.open).length, strip };
}

// Sort helpers: courses with no tee times (or no rating) go last.
const firstTime = (r: Result) => r.times?.[0]?.start ?? "~";
const lastTime = (r: Result) => r.times?.at(-1)?.start ?? "";
function slopeOf(r: Result): number | null {
  const d = difficulty(r.course);
  if (!d) return null;
  return d.tee?.slope ?? (d.level === "beginner" ? 100 : null);
}

// A short plain reason per row: what stands out about this course against the others.
function addReasons(rows: Result[]) {
  const open = rows.filter((r) => r.open);
  const prices = open.map((r) => r.price.best).filter((n): n is number => n != null);
  const minPrice = Math.min(...prices);
  const minDrive = Math.min(...open.map((r) => r.drive));
  for (const r of rows) {
    if (!r.open) continue;
    const bits: string[] = [];
    if (r.price.best != null && r.price.best === minPrice) bits.push("Lowest price here");
    if (r.drive === minDrive) bits.push("Closest");
    if (r.weather && r.weather.rain < 20 && r.weather.wind <= 8) bits.push("Calm and dry");
    else if (r.weather && r.weather.rain >= 50) bits.push(`${r.weather.rain}% chance of rain`);
    else if (r.weather && r.weather.wind >= 20) bits.push("Windy");
    if (r.times && r.times.length > 0 && r.times.length <= 3) bits.unshift(`Only ${r.times.length} time${r.times.length > 1 ? "s" : ""} left`);
    if (r.course.status === "check") bits.push("May be closed, call first");
    r.reason = bits.slice(0, 2).join(" · ");
  }
}
