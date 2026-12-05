// Course records come from data/courses.json, built by pipeline/build_courses.py.
import data from "@/data/courses.json";
import { isWeekend, type TimeWindow } from "./dates.ts";

export type Price = {
  kind: "posted" | "estimate" | null; // posted = from the course's own published rates
  low: number | null;
  high: number | null;
  weekday: number | null;
  weekend: number | null;
  twilight: number | null;
  source: string | null;
  sourceUrl: string | null;
  checked: string | null; // YYYY-MM-DD
};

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
  notes: string | null;
  confidence: string;
};

export const COURSES = data as Course[];

export function getCourse(id: string): Course | undefined {
  return COURSES.find((c) => c.id === id);
}

export function coursesIn(region: string): Course[] {
  return COURSES.filter((c) => c.region === region && c.lat != null);
}

// The green fee that applies on a given day and time, as precisely as the data allows.
export function priceFor(c: Course, date: string, window: TimeWindow): { amount: number | null; kind: Price["kind"]; label: string } {
  const p = c.price;
  if (p.kind === "posted") {
    if (window === "twilight" && p.twilight) return { amount: p.twilight, kind: "posted", label: "Twilight rate" };
    const amount = (isWeekend(date) ? p.weekend : p.weekday) ?? p.low;
    return { amount, kind: "posted", label: isWeekend(date) ? "Weekend rate" : "Weekday rate" };
  }
  if (p.kind === "estimate" && p.low) return { amount: p.low, kind: "estimate", label: "Estimate" };
  return { amount: null, kind: null, label: "Price not collected yet" };
}

export function layoutLabel(c: Course): string {
  const kind = c.layout === "regulation" ? "" : ` ${c.layout}`;
  return `${c.holes} holes${kind}`;
}

export type BookAction = { kind: "book" | "call" | "site" | "walk-on" | "none"; label: string; href: string | null };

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
