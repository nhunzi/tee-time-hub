// Drive times on real roads, looked up from a table built by pipeline/drive_times.py
// from OpenStreetMap road data (© OpenStreetMap contributors). No API call at search time.
//
// The table is a grid of points about half a mile apart over the region. For each point
// it holds the minutes to every course by the fastest road route (typical speeds, no live
// traffic). A lookup takes the grid point nearest the golfer's start.
//
// TEMPORARY: until the table for a region has been built (web/data/drive/<region>.json),
// drive times fall back to the old rough estimate (straight line x 1.3 at 38 mph), the
// same numbers the site showed before. Delete the fallback once the table is in the repo.
import fs from "node:fs";
import path from "node:path";
import { COURSES } from "./courses.ts";
import { milesBetween } from "./regions.ts";

type Table = {
  region: string;
  south: number;
  west: number;
  step_lat: number;
  step_lng: number;
  rows: number;
  cols: number;
  courses: string[];
  minutes: string; // base64, rows * cols * courses bytes; 255 = no route
};

type Loaded = { t: Table; bytes: Uint8Array; index: Map<string, number> } | null;
const loaded = new Map<string, Loaded>();

function load(region: string): Loaded {
  if (loaded.has(region)) return loaded.get(region)!;
  let out: Loaded = null;
  try {
    const t = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "drive", `${region}.json`), "utf8")) as Table;
    out = { t, bytes: Uint8Array.from(Buffer.from(t.minutes, "base64")), index: new Map(t.courses.map((id, i) => [id, i])) };
  } catch {
    out = null; // no table built yet for this region
  }
  loaded.set(region, out);
  return out;
}

// Minutes by road from (lat, lng) to each course, or null for courses with no route
// (the start is outside the region's map, or far from any road).
export function driveMinutes(region: string, lat: number, lng: number): Map<string, number | null> {
  const out = new Map<string, number | null>();
  const L = load(region);
  if (!L) {
    for (const c of COURSES) if (c.region === region) out.set(c.id, Math.round(((milesBetween(lat, lng, c.lat, c.lng) * 1.3) / 38) * 60 + 4));
    return out;
  }
  const { t, bytes, index } = L;
  const r0 = Math.round((lat - t.south) / t.step_lat);
  const c0 = Math.round((lng - t.west) / t.step_lng);
  for (const [id, k] of index) {
    let best: number | null = null;
    // The nearest grid point, or the closest one around it with a road nearby (lakeshores).
    for (let ring = 0; ring <= 2 && best == null; ring++) {
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || c < 0 || r >= t.rows || c >= t.cols) continue;
          const v = bytes[(r * t.cols + c) * t.courses.length + k];
          if (v !== 255 && (best == null || v < best)) best = v;
        }
      }
    }
    out.set(id, best);
  }
  return out;
}
