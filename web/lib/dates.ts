// Dates are plain "YYYY-MM-DD" strings in the region's own time zone.

export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekday(date: string): number {
  return new Date(date + "T12:00:00Z").getUTCDay(); // 0 = Sunday
}

export function isWeekend(date: string): boolean {
  const d = weekday(date);
  return d === 0 || d === 6;
}

export function dayLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export function longDayLabel(date: string): string {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
}

export type TimeWindow = "morning" | "midday" | "afternoon" | "twilight";

export const WINDOWS: { key: TimeWindow; label: string; hours: [number, number]; text: string }[] = [
  { key: "morning", label: "Morning", hours: [6, 10], text: "6–10am" },
  { key: "midday", label: "Midday", hours: [10, 13], text: "10am–1pm" },
  { key: "afternoon", label: "Afternoon", hours: [13, 16], text: "1–4pm" },
  { key: "twilight", label: "Twilight", hours: [16, 20], text: "after 4pm" },
];

export function getWindow(key: string | undefined) {
  return WINDOWS.find((w) => w.key === key) ?? WINDOWS[0];
}

// Several time windows can be picked at once ("morning + twilight").
// In the URL they're a comma list: t=morning,twilight.
export function readWindows(v: string | undefined): TimeWindow[] {
  const keys = (v ?? "").split(",");
  const picked = WINDOWS.filter((w) => keys.includes(w.key)).map((w) => w.key);
  return picked;
}

// Hour of the day (0-23.99) in a time zone.
export function hourIn(timeZone: string, now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((x) => x.type === t)?.value ?? 0);
  return get("hour") + get("minute") / 60;
}

// When nobody picks: the next window with at least an hour left today,
// or tomorrow morning once the day is done.
export function defaultWhen(today: string, hour: number): { date: string; window: TimeWindow } {
  const w = WINDOWS.find((x) => hour <= x.hours[1] - 1);
  return w ? { date: today, window: w.key } : { date: addDays(today, 1), window: "morning" };
}

// A tee time range in whole hours: from 2pm (14) up to 6pm (18), "to" not included.
// The search uses a range; the four windows above stay for prices (twilight rate),
// tee sheet groupings and tap counts.
export type Range = { from: number; to: number };
export const DAY_START = 6;
export const DAY_END = 20;
export const ANY_TIME: Range = { from: DAY_START, to: DAY_END };

// URL form t=14-18. Older links with window names (t=morning,twilight) still work.
export function readRange(v: string | undefined): Range | null {
  const m = (v ?? "").match(/^(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const from = Math.max(DAY_START, Math.min(Number(m[1]), DAY_END - 1));
    const to = Math.min(DAY_END, Math.max(Number(m[2]), from + 1));
    return { from, to };
  }
  const ws = WINDOWS.filter((w) => readWindows(v).includes(w.key));
  return ws.length ? { from: ws[0].hours[0], to: ws[ws.length - 1].hours[1] } : null;
}

export function rangeWindows(r: Range): TimeWindow[] {
  return WINDOWS.filter((w) => w.hours[0] < r.to && w.hours[1] > r.from).map((w) => w.key);
}

const ampm = (h: number) => (h === 12 ? "noon" : h === 24 ? "midnight" : h > 12 ? `${h - 12}pm` : `${h}am`);

// "Any time", "After 4pm", "Before 10am", "2–6pm", "9am–1pm".
export function rangeLabel(r: Range): { label: string; text: string } {
  if (r.from <= DAY_START && r.to >= DAY_END) return { label: "Any time", text: "" };
  if (r.to >= DAY_END) return { label: `After ${ampm(r.from)}`, text: "" };
  if (r.from <= DAY_START) return { label: `Before ${ampm(r.to)}`, text: "" };
  const a = ampm(r.from), b = ampm(r.to);
  const same = (r.from < 12 && r.to < 12) || (r.from > 12 && r.to > 12);
  return { label: same ? `${a.replace(/am|pm/, "")}–${b}` : `${a}–${b}`, text: "" };
}

// When nobody picks: the rest of today, from the next whole hour; once it's
// past 6pm, all of tomorrow.
export function autoWhen(today: string, hour: number): { date: string; range: Range } {
  const from = Math.max(DAY_START, Math.ceil(hour));
  return from <= DAY_END - 2 ? { date: today, range: { from, to: DAY_END } } : { date: addDays(today, 1), range: ANY_TIME };
}

export function inWindows(hour: number, windows: TimeWindow[] | Range): boolean {
  if (!Array.isArray(windows)) return hour >= windows.from && hour < windows.to;
  return WINDOWS.some((w) => windows.includes(w.key) && hour >= w.hours[0] && hour < w.hours[1]);
}

// "Morning", "Morning + Twilight", "Any time"; text is the hours ("6am–1pm" when they join up).
export function windowsLabel(windows: TimeWindow[]): { label: string; text: string } {
  const ws = WINDOWS.filter((w) => windows.includes(w.key));
  if (ws.length === WINDOWS.length) return { label: "Any time", text: "all day" };
  if (ws.length === 1) return { label: ws[0].label, text: ws[0].text };
  const i = WINDOWS.indexOf(ws[0]);
  const joined = ws.every((w, k) => WINDOWS[i + k] === w);
  const fmt = (h: number) => (h === 12 ? "noon" : h > 12 ? `${h - 12}pm` : `${h}am`);
  return {
    label: ws.map((w) => w.label).join(" + "),
    text: joined ? (ws[ws.length - 1].key === "twilight" ? `after ${fmt(ws[0].hours[0])}` : `${fmt(ws[0].hours[0])}–${fmt(ws[ws.length - 1].hours[1])}`) : ws.map((w) => w.text).join(", "),
  };
}

// "December", or "December – January" when the days cross a month.
export function monthsOf(days: string[]): string {
  const ms = days.map((d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }));
  return [...new Set(ms)].join(" – ");
}
