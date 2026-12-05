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
  { key: "twilight", label: "Twilight", hours: [16, 19], text: "after 4pm" },
];

export function getWindow(key: string | undefined) {
  return WINDOWS.find((w) => w.key === key) ?? WINDOWS[0];
}
