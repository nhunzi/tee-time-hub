// Regions the app covers and the starting points a golfer can search from.
// Adding a region = add an entry here and its courses to data/courses.json.

export type Origin = { key: string; label: string; lat: number; lng: number };

export type Region = {
  key: string;
  label: string;
  timeZone: string;
  centre: { lat: number; lng: number };
  origins: Origin[];
};

export const REGIONS: Region[] = [
  {
    key: "phoenix",
    label: "Phoenix metro",
    timeZone: "America/Phoenix",
    centre: { lat: 33.45, lng: -112.07 },
    origins: [
      { key: "downtown-phoenix", label: "Downtown Phoenix", lat: 33.4484, lng: -112.074 },
      { key: "north-phoenix", label: "North Phoenix", lat: 33.68, lng: -112.07 },
      { key: "scottsdale", label: "Scottsdale", lat: 33.4942, lng: -111.9261 },
      { key: "north-scottsdale", label: "North Scottsdale", lat: 33.68, lng: -111.89 },
      { key: "tempe", label: "Tempe", lat: 33.4255, lng: -111.94 },
      { key: "mesa", label: "Mesa", lat: 33.4152, lng: -111.8315 },
      { key: "chandler", label: "Chandler", lat: 33.3062, lng: -111.8413 },
      { key: "gilbert", label: "Gilbert", lat: 33.3528, lng: -111.789 },
      { key: "glendale", label: "Glendale", lat: 33.5387, lng: -112.186 },
      { key: "peoria", label: "Peoria", lat: 33.5806, lng: -112.2374 },
      { key: "surprise", label: "Surprise", lat: 33.6292, lng: -112.3679 },
      { key: "goodyear", label: "Goodyear", lat: 33.4353, lng: -112.3577 },
      { key: "fountain-hills", label: "Fountain Hills", lat: 33.6117, lng: -111.7174 },
    ],
  },
  {
    key: "capital-region",
    label: "Capital Region, NY",
    timeZone: "America/New_York",
    centre: { lat: 42.8, lng: -73.85 },
    origins: [
      { key: "albany", label: "Albany", lat: 42.6526, lng: -73.7562 },
      { key: "schenectady", label: "Schenectady", lat: 42.8142, lng: -73.9396 },
      { key: "glenville", label: "Glenville", lat: 42.869, lng: -73.918 },
      { key: "clifton-park", label: "Clifton Park", lat: 42.8656, lng: -73.7709 },
      { key: "saratoga-springs", label: "Saratoga Springs", lat: 43.0831, lng: -73.7846 },
      { key: "troy", label: "Troy", lat: 42.7284, lng: -73.6918 },
      { key: "glens-falls", label: "Glens Falls", lat: 43.3095, lng: -73.644 },
    ],
  },
];

export function getRegion(key: string | undefined): Region {
  return REGIONS.find((r) => r.key === key) ?? REGIONS[0];
}

export function nearestRegion(lat: number, lng: number): Region {
  return REGIONS.reduce((best, r) =>
    milesBetween(lat, lng, r.centre.lat, r.centre.lng) < milesBetween(lat, lng, best.centre.lat, best.centre.lng) ? r : best
  );
}

export function milesBetween(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const p = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * p) / 2) ** 2 +
    Math.cos(aLat * p) * Math.cos(bLat * p) * Math.sin(((bLng - aLng) * p) / 2) ** 2;
  return 7918 * Math.asin(Math.sqrt(h));
}

// Drive time estimate until a routing API is connected: straight-line miles,
// times 1.3 for real roads, at 38 mph average, plus 4 minutes to get going.
export function estimateDriveMinutes(miles: number): number {
  return Math.round(((miles * 1.3) / 38) * 60 + 4);
}
