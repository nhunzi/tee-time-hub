// Regions the app covers and the starting points a golfer can search from.
// Adding a region = add an entry here and its courses to data/courses.json
// (pipeline/build_courses.py, REGIONS). The app serves the Capital Region only for now.

export type Origin = { key: string; label: string; lat: number; lng: number };

export type Region = {
  key: string;
  label: string;
  timeZone: string;
  centre: { lat: number; lng: number };
  origins: Origin[];
  defaultOrigin: string; // key of the town searches start from
};

export const REGIONS: Region[] = [
  {
    key: "capital-region",
    label: "Capital Region, NY",
    timeZone: "America/New_York",
    centre: { lat: 42.8, lng: -73.85 },
    defaultOrigin: "saratoga-springs",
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

// The town a search starts from when none is chosen.
export function defaultOrigin(region: Region): Origin {
  return region.origins.find((o) => o.key === region.defaultOrigin) ?? region.origins[0];
}
