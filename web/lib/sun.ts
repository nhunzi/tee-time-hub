// Sunrise, sunset and twilight for a place and day, worked out from the sun's
// position (the standard NOAA-style formulas, accurate to within a few minutes). No API.
//
// What each means on a golf course:
//   first light  = civil dawn, sun 6° below the horizon: enough light to see a ball
//   sunrise / sunset
//   last light   = civil dusk, sun 6° below: about the last time you can follow a ball
//   dark         = nautical dusk, sun 12° below: too dark to play
const RAD = Math.PI / 180;
const DAY_MS = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const TILT = RAD * 23.4397;

const toDays = (ms: number) => ms / DAY_MS - 0.5 + J1970 - J2000;
const fromJulian = (j: number) => new Date((j + 0.5 - J1970) * DAY_MS);

export type SunTimes = { firstLight: Date; sunrise: Date; sunset: Date; lastLight: Date; dark: Date };

export function sunTimes(date: string, lat: number, lng: number): SunTimes | null {
  // Local solar noon of that calendar day, as a starting point.
  const noonMs = Date.parse(`${date}T12:00:00Z`) - (lng / 15) * 3600000;
  const lw = RAD * -lng;
  const phi = RAD * lat;
  const n = Math.round(toDays(noonMs) - 0.0009 - lw / (2 * Math.PI));
  const ds = 0.0009 + lw / (2 * Math.PI) + n;
  const M = RAD * (357.5291 + 0.98560028 * ds); // sun's mean anomaly
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + RAD * 102.9372 + Math.PI; // ecliptic longitude
  const dec = Math.asin(Math.sin(TILT) * Math.sin(L)); // declination
  const noon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);

  // Rise and set for the sun at a given angle below the horizon.
  const at = (deg: number): [Date, Date] | null => {
    const cosW = (Math.sin(RAD * deg) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
    if (cosW < -1 || cosW > 1) return null; // polar day or night
    const w = Math.acos(cosW);
    const set = J2000 + 0.0009 + (w + lw) / (2 * Math.PI) + n + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    return [fromJulian(noon - (set - noon)), fromJulian(set)];
  };
  const sun = at(-0.833);
  const civil = at(-6);
  const nautical = at(-12);
  if (!sun || !civil || !nautical) return null;
  return { firstLight: civil[0], sunrise: sun[0], sunset: sun[1], lastLight: civil[1], dark: nautical[1] };
}

export function clockIn(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(d).replace(" AM", "a").replace(" PM", "p");
}

// Latest start that finishes before last light, at a normal pace.
export const PACE_MINUTES = { 18: 255, 9: 130 } as const; // about 4¼ hours and 2 hours 10
export function latestStart(s: SunTimes, holes: 9 | 18): Date {
  return new Date(s.lastLight.getTime() - PACE_MINUTES[holes] * 60000);
}
