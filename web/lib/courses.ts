// Course records come from data/courses.json, built by pipeline/build_courses.py.
import data from "@/data/courses.json";
import { isWeekend, type TimeWindow } from "./dates.ts";

export type Price = {
  kind: "posted" | "sample" | null; // posted = the course's own published rates; sample = made up for Preview; null = not collected
  low: number | null;
  high: number | null;
  weekday: number | null;
  weekend: number | null;
  twilight: number | null;
  cartIncluded?: boolean;
  cartFee?: number | null; // posted cart fee per player, 18 holes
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
export type DayPrice = { amount: number | null; kind: Price["kind"]; label: string; twilight: number | null; best: number | null };

export function priceFor(c: Course, date: string, windows: TimeWindow | TimeWindow[]): DayPrice {
  const list = Array.isArray(windows) ? windows : [windows];
  const p = c.price;
  if (!p.kind) return { amount: null, kind: null, label: "Rates not posted", twilight: null, best: null };
  const pre = "";
  const weekend = isWeekend(date);
  const standard = (weekend ? p.weekend : p.weekday) ?? p.low ?? null;
  const twilight = list.includes("twilight") && p.twilight && (standard == null || p.twilight < standard) ? p.twilight : null;
  // Only twilight hours searched: the twilight rate is the price.
  if (twilight != null && list.length === 1) return { amount: twilight, kind: p.kind, label: `${pre}twilight rate`, twilight: null, best: twilight };
  const best = twilight != null && standard != null ? Math.min(standard, twilight) : standard ?? twilight;
  return { amount: standard ?? twilight, kind: p.kind, label: `${pre}${weekend ? "weekend" : "weekday"} rate`, twilight: standard == null ? null : twilight, best };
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
