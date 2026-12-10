// Rule-based reader for plain-English searches ("cheap but nice, 3 of us, after 4 Saturday").
// Fills the same fields as the search form. An LLM parser can replace this on the
// server later; this stays as the fallback.
import { addDays, weekday, WINDOWS, DAY_END, DAY_START, type Range, type TimeWindow } from "./dates.ts";
import type { Origin } from "./regions.ts";

export type Parsed = {
  date?: string;
  window?: TimeWindow;
  range?: Range; // tee time hours; set whenever a time is understood
  players?: number;
  maxPrice?: number;
  holes?: 9 | 18;
  maxDrive?: number;
  sort?: "recommended" | "price" | "distance" | "weather";
  origin?: string; // origin key
};

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, a: 1 };

export function parseQuery(text: string, today: string, origins: Origin[] = []): Parsed {
  const t = " " + text.toLowerCase().replace(/[,.!?]/g, " ").replace(/\s+/g, " ") + " ";
  const out: Parsed = {};

  // Day
  if (/\btoday\b|\btonight\b|this afternoon|this morning/.test(t)) out.date = today;
  else if (/\btomorrow\b|\btmrw\b/.test(t)) out.date = addDays(today, 1);
  else if (/\bweekend\b/.test(t)) out.date = nextDay(today, 6);
  else {
    const i = DAYS.findIndex((d) => new RegExp(`\\b(${d}|${d.slice(0, 3)})\\b`).test(t));
    if (i >= 0) out.date = nextDay(today, i, /\bnext\s+(\w+)/.test(t));
  }

  // Time of day
  const after = t.match(/\b(?:after|past|from|at|around)\s+(\d{1,2})(?::\d\d)?\s*(am|pm)?/);
  if (/\btwilight\b|\bevening\b|\bsunset\b|after work/.test(t)) out.window = "twilight";
  else if (after) {
    let h = Number(after[1]);
    if (after[2] === "pm" || (!after[2] && h < 7)) h += 12;
    out.window = h >= 16 ? "twilight" : h >= 13 ? "afternoon" : h >= 10 ? "midday" : "morning";
  } else if (/\bmorning\b|\bearly\b|\bdawn\b|first tee/.test(t)) out.window = "morning";
  else if (/\bnoon\b|\blunch\b|\bmidday\b|\blate morning\b/.test(t)) out.window = "midday";
  else if (/\bafternoon\b/.test(t)) out.window = "afternoon";
  const before = t.match(/\b(?:before|by|until)\s+(\d{1,2})(?::\d\d)?\s*(am|pm)?/);
  const bare = !after && !before ? t.match(/\b(\d{1,2})(?::\d\d)?\s*(am|pm)\b/) : null;
  if (after && !/\btwilight\b|\bevening\b|\bsunset\b|after work/.test(t)) {
    let h = Number(after[1]);
    if (after[2] === "pm" || (!after[2] && h < 7)) h += 12;
    out.range = { from: Math.max(DAY_START, Math.min(h, DAY_END - 1)), to: DAY_END };
  } else if (before) {
    let h = Number(before[1]);
    if (before[2] === "pm" || (!before[2] && h < 7)) h += 12;
    out.range = { from: DAY_START, to: Math.max(DAY_START + 1, Math.min(h, DAY_END)) };
  } else if (bare) {
    // A bare time ("Sat 2pm", "at 9:30am") means about then: that hour and the two after.
    let h = Number(bare[1]);
    if (bare[2] === "pm" && h < 12) h += 12;
    if (bare[2] === "am" && h === 12) h = 0;
    const from = Math.max(DAY_START, Math.min(h, DAY_END - 1));
    out.range = { from, to: Math.min(DAY_END, from + 2) };
    if (!out.window) out.window = from >= 16 ? "twilight" : from >= 13 ? "afternoon" : from >= 10 ? "midday" : "morning";
  } else if (out.window) {
    const w = WINDOWS.find((x) => x.key === out.window)!;
    out.range = { from: w.hours[0], to: w.hours[1] };
  }

  // Players
  const group = t.match(/\b(\d|one|two|three|four)\s+(?:of us|players?|people|guys|golfers|ppl)\b/);
  if (group) out.players = Number(group[1]) || NUMBERS[group[1]];
  else if (/\bfoursome\b/.test(t)) out.players = 4;
  else if (/\bthreesome\b/.test(t)) out.players = 3;
  else if (/\btwosome\b|\bcouple\b|me and my|with my (wife|husband|partner|dad|son|daughter|friend|buddy)/.test(t)) out.players = 2;
  else if (/\bsolo\b|\bjust me\b|\bsingle\b|\bby myself\b/.test(t)) out.players = 1;

  // Price
  const price = t.match(/(?:under|below|less than|max|up to|<)\s*\$?\s*(\d{2,3})|\$(\d{2,3})\b/);
  if (price) out.maxPrice = Number(price[1] ?? price[2]);

  // Holes
  if (/\b9\b|\bnine\b/.test(t) && /hole|\bnine\b/.test(t)) out.holes = 9;
  else if (/\b18\b|\beighteen\b|full round/.test(t)) out.holes = 18;

  // Drive
  const drive = t.match(/(?:within|under|less than|max)\s+(\d{1,2})\s*(?:min|minutes|mins)\b|(\d{1,2})\s*(?:min|minutes|mins)\s+(?:drive|away)/);
  if (drive) out.maxDrive = Number(drive[1] ?? drive[2]);
  else if (/\bclose\b|\bnearby\b|\bnear me\b|\bclose by\b/.test(t)) out.maxDrive = 20;

  // Order
  const cheap = /\bcheap\b|\bcheapest\b|\bbudget\b|\binexpensive\b|\bbargain\b|\bdeal\b/.test(t);
  const nice = /\bnice\b|\bgood\b|\bbest\b|\bgreat\b|\bupscale\b|\bfancy\b|\bsplurge\b/.test(t);
  if (/\bclosest\b|\bnearest\b/.test(t)) out.sort = "distance";
  else if (/best weather|\bcalm\b|\bno wind\b|\bdry\b/.test(t)) out.sort = "weather";
  else if (cheap && !nice) out.sort = "price";
  else if (nice) out.sort = "recommended";

  // Starting point
  for (const o of origins) {
    if (new RegExp(`\\b${o.label.toLowerCase()}\\b`).test(t)) {
      out.origin = o.key;
      break;
    }
  }
  return out;
}

// The next given weekday on or after today (or the week after with "next").
function nextDay(today: string, target: number, skipWeek = false): string {
  let diff = (target - weekday(today) + 7) % 7;
  if (skipWeek && diff < 7) diff += diff === 0 ? 7 : 0;
  return addDays(today, diff);
}
