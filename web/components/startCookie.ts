// The golfer's start for drive times, kept on this device in a cookie so course pages
// opened directly (a shared link) can show drive times too. Read on the server by
// readFilters (lib/search.ts, START_COOKIE). Location is rounded to about 100 m.
export function saveStart(start: string | { lat: number; lng: number } | null) {
  if (!start) return;
  const value = typeof start === "string" ? `o:${start}` : `ll:${start.lat.toFixed(3)},${start.lng.toFixed(3)}`;
  document.cookie = `start=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}
