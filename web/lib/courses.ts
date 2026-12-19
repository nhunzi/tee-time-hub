// Course records come from data/courses.json, built by pipeline/build_courses.py.
import data from "@/data/courses.json";
import { weekday, type Range } from "./dates.ts";

export type PriceChange = { days: "all" | "weekday" | "weekend"; from: number; amount: number };

export type Price = {
  kind: "posted" | "sample" | null; // posted = the course's own published rates; sample = made up for Preview; null = not collected
  low: number | null;
  high: number | null;
  weekday: number | null;
  weekend: number | null;
  twilight: number | null;
  cartIncluded?: boolean;
  cartFee?: number | null; // posted cart fee per player, 18 holes
  // Prices that change during the day, from the course's own rates page (time_rates in the
  // rates CSV): from minute `from` (after midnight) on, on those days, a round costs `amount`.
  changes?: PriceChange[];
  weekendDays?: number[] | null; // days the weekend rate applies (0 = Sunday); null = Sat and Sun
  source: string | null;
  sourceUrl: string | null;
  checked: string | null; // YYYY-MM-DD
};

// Scorecard from OpenGolfAPI (community data on OpenStreetMap, ODbL). A 27-hole
// club has one layout per pair of nines.
export type Tee = { name: string; gender: string | null; yards: number | null; par: number | null; rating: number | null; slope: number | null };
export type Hole = { n: number; par: number | null; hcp: number | null; yards: Record<string, number> };
export type Scorecard = {
  source: string;
  checked: string;
  layouts: { ogId: string; name: string; par: number | null; tees: Tee[]; holes: Hole[] }[];
};

export type Season = { opens: string; closes: string; confirmed: boolean }; // "MM-DD"

export type Course = {
  id: string;
  region: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  coordQuality: string;
  access: string;
  holes: number;
  layout: "regulation" | "executive" | "par 3";
  bookingSystem: string | null;
  bookingMethod: "online" | "phone" | "walk-on" | "unknown";
  bookingUrl: string | null;
  phone: string | null;
  website: string | null;
  gnFacility: number | null;
  placeId: string | null;
  address: string | null;
  price: Price;
  tier: "Value" | "Mid" | "Premium" | null; // internal guess, used for ordering only, never shown
  status: "open" | "check";
  season: Season;
  notes: string | null;
  confidence: string;
  scorecard?: Scorecard;
};

export const COURSES = data as Course[];

export function getCourse(id: string): Course | undefined {
  return COURSES.find((c) => c.id === id);
}

export function coursesIn(region: string): Course[] {
  return COURSES.filter((c) => c.region === region && c.lat != null);
}

// The green fee for a day: the course's standard weekday or weekend rate, which is what
// most tee times in the hours cost. When the hours reach twilight and the course posts a
// cheaper twilight rate, that comes along separately ("$39 after 4pm"). `best` is the
// lowest price actually on offer in the hours, used for sorting and the price limit.
// The price for one round, worked out for the searched day and hours:
//   amount = the price at the start of the hours searched (the card's headline)
//   later  = a different price that starts inside those hours, e.g. twilight at 4pm in a 2-5pm search
//   best   = the lower of the two (the max-price filter uses it)
//   cart   = "included", a posted per-player fee, or null when the course doesn't post one
export type DayPrice = {
  amount: number | null;
  kind: Price["kind"];
  later: { amount: number; from: number } | null;
  best: number | null;
  cart: "included" | number | null;
};

// Is the weekend rate in force on this date at this course? Most courses: Saturday and Sunday.
export function courseWeekend(c: Course, date: string): boolean {
  const days = c.price.weekendDays ?? [6, 0];
  return days.includes(weekday(date));
}

// The price of a round starting at `minute` (after midnight) on `date`. null when no rates are posted.
export function priceAt(c: Course, date: string, minute: number): number | null {
  const p = c.price;
  if (!p.kind) return null;
  const weekend = courseWeekend(c, date);
  let price = (weekend ? p.weekend : p.weekday) ?? p.low ?? null;
  for (const ch of p.changes ?? []) {
    const applies = ch.days === "all" || (ch.days === "weekend") === weekend;
    if (applies && ch.from <= minute) price = ch.amount;
  }
  return price;
}

export function priceFor(c: Course, date: string, range: Range): DayPrice {
  const p = c.price;
  const cart = p.cartIncluded ? "included" : p.cartFee ?? null;
  if (!p.kind) return { amount: null, kind: null, later: null, best: null, cart };
  const start = Math.round(range.from * 60);
  const end = Math.round(range.to * 60);
  const amount = priceAt(c, date, start);
  let later: DayPrice["later"] = null;
  for (const ch of p.changes ?? []) {
    if (ch.from <= start || ch.from >= end) continue;
    const at = priceAt(c, date, ch.from);
    if (at != null && at !== amount) {
      later = { amount: at, from: ch.from };
      break;
    }
  }
  const best = later && amount != null ? Math.min(amount, later.amount) : amount;
  return { amount, kind: p.kind, later, best, cart };
}

// "4pm", "12:30pm" for a minute after midnight.
export function minuteLabel(m: number): string {
  const h = Math.floor(m / 60), mm = m % 60;
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}

// The cart line under a price: "+$20 cart", "Cart included", "Cart not posted".
export function cartText(cart: DayPrice["cart"]): string {
  return cart === "included" ? "Cart included" : cart != null ? `+$${cart} cart` : "Cart not posted";
}

// Is the course in season on this date? Uses the course's own dates when confirmed,
// otherwise the region's typical season.
export function inSeason(c: Course, date: string): boolean {
  const md = date.slice(5);
  const { opens, closes } = c.season;
  return opens <= closes ? md >= opens && md <= closes : md >= opens || md <= closes;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function seasonText(c: Course): string {
  const o = MONTHS[Number(c.season.opens.slice(0, 2)) - 1];
  const cl = MONTHS[Number(c.season.closes.slice(0, 2)) - 1];
  return c.season.confirmed ? `Open ${o} to ${cl}` : `Usually open ${o} to ${cl} (not confirmed by the course)`;
}

export function opensText(c: Course): string {
  const o = MONTHS[Number(c.season.opens.slice(0, 2)) - 1];
  return c.season.confirmed ? `Opens ${o} ${Number(c.season.opens.slice(3))}` : `Usually opens in ${o}`;
}

export function layoutLabel(c: Course): string {
  const kind = c.layout === "regulation" ? "" : ` ${c.layout}`;
  return `${c.holes} holes${kind}`;
}

export type BookAction = { kind: "book" | "call" | "site" | "walk-on" | "none"; label: string; href: string | null };

// Out of season, booking pages are often empty, so point golfers to a call or the course site.
export function offSeasonAction(c: Course): BookAction {
  if (c.phone) return { kind: "call", label: "Call", href: `tel:${c.phone.replace(/[^0-9+]/g, "")}` };
  if (c.website) return { kind: "site", label: "Course site", href: c.website };
  return { kind: "none", label: "No contact info", href: null };
}

export function bookAction(c: Course): BookAction {
  if (c.bookingUrl && c.bookingMethod === "online") return { kind: "book", label: "Book", href: c.bookingUrl };
  if (c.phone && (c.bookingMethod === "phone" || !c.bookingUrl))
    return { kind: "call", label: "Call", href: `tel:${c.phone.replace(/[^0-9+]/g, "")}` };
  if (c.bookingUrl) return { kind: "book", label: "Book", href: c.bookingUrl };
  if (c.bookingMethod === "walk-on") return { kind: "walk-on", label: "Walk on", href: c.website };
  if (c.website) return { kind: "site", label: "Course site", href: c.website };
  return { kind: "none", label: "No booking info", href: null };
}

export function directionsUrl(c: Course): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
}
