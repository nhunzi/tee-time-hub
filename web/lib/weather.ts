// Weather from the National Weather Service (api.weather.gov): free, public domain, US only.
// Two calls per location: /points gives the forecast URLs for that spot, then the forecast itself.
// Responses are cached by Next.js: points for 30 days, forecasts for an hour.
import { type Range, type TimeWindow, inWindows } from "./dates.ts";

const UA = "TeeTimeHub (https://github.com/nhunzi/tee-time-hub)";

export type Hour = {
  date: string; // local YYYY-MM-DD
  hour: number; // local 0-23
  temp: number; // °F
  feels: number; // °F, what it feels like: NWS wind chill when cold and windy, heat index when hot
  wind: number; // mph, upper end of NWS range
  gust: number | null;
  rain: number; // % chance
  inches: number; // forecast rain (liquid) in this hour, from NWS's 6-hour amounts spread evenly
  snow: number; // forecast snowfall in inches, the same way
  sky: string; // NWS short forecast, e.g. "Mostly Sunny"
  dir: string; // wind from, e.g. "NW"
};

export type Day = { date: string; name: string; high: number | null; low: number | null; sky: string; rain: number };

export type Forecast = { hours: Hour[]; days: Day[] };

async function nws(url: string, revalidate: number) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/geo+json" },
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`NWS ${res.status} ${url}`);
  return res.json();
}

function mph(text: string | undefined): number {
  const nums = (text ?? "").match(/\d+/g);
  return nums ? Number(nums[nums.length - 1]) : 0;
}

type NwsPeriod = {
  startTime: string;
  name: string;
  isDaytime: boolean;
  temperature: number;
  windSpeed: string;
  windGust?: string | null;
  windDirection?: string;
  shortForecast: string;
  probabilityOfPrecipitation?: { value: number | null };
  relativeHumidity?: { value: number | null };
};

// "Feels like", with the National Weather Service's own formulas
// (the same ones behind its apparent temperature).
// Wind chill: at or below 50°F with wind of 3 mph or more.
// Heat index: at 80°F and above (Rothfusz regression with NWS adjustments).
// Otherwise it feels like the temperature.
export function feelsLike(t: number, windMph: number, rh: number | null): number {
  if (t <= 50 && windMph >= 3) {
    const v = Math.pow(windMph, 0.16);
    return Math.round(35.74 + 0.6215 * t - 35.75 * v + 0.4275 * t * v);
  }
  if (t >= 80 && rh != null) {
    const simple = 0.5 * (t + 61 + (t - 68) * 1.2 + rh * 0.094);
    if (simple < 80) return Math.round(simple);
    let hi = -42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh - 0.00683783 * t * t
      - 0.05481717 * rh * rh + 0.00122874 * t * t * rh + 0.00085282 * t * rh * rh - 0.00000199 * t * t * rh * rh;
    if (rh < 13 && t <= 112) hi -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(t - 95)) / 17);
    else if (rh > 85 && t <= 87) hi += ((rh - 85) / 10) * ((87 - t) / 5);
    return Math.round(hi);
  }
  return t;
}

// NWS gives rain and snow amounts in blocks (usually 6 hours, in mm), on its grid data.
// We spread each block evenly over its hours, in inches, so any stretch of hours can be
// added up. We only ever show sums over several hours, never one hour's share.
type GridSeries = { values: { validTime: string; value: number | null }[] } | undefined;
const hourKey = (iso: string) => Math.floor(Date.parse(iso) / 3600000);
function perHour(series: GridSeries): Map<number, number> {
  const out = new Map<number, number>();
  for (const v of series?.values ?? []) {
    const [start, dur] = v.validTime.split("/");
    const m = dur.match(/P(?:(\d+)D)?T?(?:(\d+)H)?/);
    const n = Math.max(1, Number(m?.[1] ?? 0) * 24 + Number(m?.[2] ?? 0));
    const each = (v.value ?? 0) / 25.4 / n;
    for (let i = 0; i < n; i++) out.set(hourKey(start) + i, each);
  }
  return out;
}

// Forecast amount over some hours, in words: "0.3 in of rain", "2 in of snow", null when dry.
export function amountText(hours: Hour[]): string | null {
  const rain = hours.reduce((s, h) => s + h.inches, 0);
  const snow = hours.reduce((s, h) => s + h.snow, 0);
  if (snow >= 0.1) return `${snow < 1 ? snow.toFixed(1) : Math.round(snow)} in of snow`;
  if (rain < 0.01) return null;
  if (rain < 0.1) return "under 0.1 in of rain";
  return `${rain.toFixed(rain < 1 ? 1 : 2).replace(/0$/, "")} in of rain`;
}
// Short form for tight spots: '0.3"', or '2" snow' with kind (the sky icon already says snow on the week list).
export function amountShort(hours: Hour[], kind = false): string {
  const t = amountText(hours);
  if (!t) return "";
  if (t.startsWith("under")) return '<0.1"';
  const [n, , , what] = t.split(" ");
  return kind && what === "snow" ? `${n}" snow` : `${n}"`;
}

export async function getForecast(lat: number, lng: number): Promise<Forecast | null> {
  try {
    const point = await nws(`https://api.weather.gov/points/${lat.toFixed(3)},${lng.toFixed(3)}`, 60 * 60 * 24 * 30);
    const [hourly, daily, grid] = await Promise.all([
      nws(point.properties.forecastHourly, 3600),
      nws(point.properties.forecast, 3600).catch(() => null),
      nws(point.properties.forecastGridData, 3600).catch(() => null),
    ]);
    const rainBy = perHour(grid?.properties?.quantitativePrecipitation);
    const snowBy = perHour(grid?.properties?.snowfallAmount);
    const hours: Hour[] = (hourly.properties.periods as NwsPeriod[]).map((p) => ({
      date: p.startTime.slice(0, 10),
      hour: Number(p.startTime.slice(11, 13)),
      temp: p.temperature,
      feels: feelsLike(p.temperature, mph(p.windSpeed), p.relativeHumidity?.value ?? null),
      wind: mph(p.windSpeed),
      gust: p.windGust ? mph(p.windGust) : null,
      rain: p.probabilityOfPrecipitation?.value ?? 0,
      inches: rainBy.get(hourKey(p.startTime)) ?? 0,
      snow: snowBy.get(hourKey(p.startTime)) ?? 0,
      sky: p.shortForecast,
      dir: p.windDirection ?? "",
    }));
    const days: Day[] = [];
    for (const p of (daily?.properties.periods ?? []) as NwsPeriod[]) {
      const date = p.startTime.slice(0, 10);
      let d = days.find((x) => x.date === date);
      if (!d) {
        d = { date, name: p.name, high: null, low: null, sky: p.shortForecast, rain: 0 };
        days.push(d);
      }
      if (p.isDaytime) {
        d.high = p.temperature;
        d.sky = p.shortForecast;
        d.name = p.name;
      } else d.low = p.temperature;
      d.rain = Math.max(d.rain, p.probabilityOfPrecipitation?.value ?? 0);
    }
    return { hours, days };
  } catch (e) {
    console.error("weather:", (e as Error).message);
    return null;
  }
}

export type WindowWeather = { temp: number; feels: number; wind: number; rain: number; amount: string; sky: string };

// Weather summary for a date and time window: average temperature, worst wind and rain chance.
export function weatherFor(f: Forecast | null, date: string, windows: TimeWindow[] | Range): WindowWeather | null {
  if (!f) return null;
  const hrs = f.hours.filter((h) => h.date === date && inWindows(h.hour, windows));
  if (!hrs.length) return null;
  const skies = hrs.map((h) => h.sky);
  const sky = skies.sort((a, b) => skies.filter((s) => s === b).length - skies.filter((s) => s === a).length)[0];
  return {
    temp: Math.round(hrs.reduce((s, h) => s + h.temp, 0) / hrs.length),
    feels: Math.round(hrs.reduce((s, h) => s + h.feels, 0) / hrs.length),
    wind: Math.max(...hrs.map((h) => h.wind)),
    rain: Math.max(...hrs.map((h) => h.rain)),
    amount: amountShort(hrs, true),
    sky,
  };
}

// How playable the weather is, 0 (great) and up. Used for "best weather" sort and Recommended.
// Smooth, so two courses a few degrees or a few mph apart sort differently
// (big steps made every December course tie, and the sort fell back to drive).
// Roughly: each 10% of rain chance costs 6, each mph of wind over 6 costs 1.5,
// each degree away from 72°F costs 0.6, and the sky adds a little.
export function weatherPenalty(w: WindowWeather | null): number {
  if (!w) return 40; // no forecast: below any course we know is fine
  let p = w.rain * 0.6;
  p += Math.max(0, w.wind - 6) * 1.5;
  p += Math.abs(w.feels - 72) * 0.6; // what it feels like, not the thermometer
  const sky = w.sky.toLowerCase();
  if (/thunder|snow|sleet|freezing/.test(sky)) p += 25;
  else if (/rain|shower|drizzle/.test(sky)) p += 8;
  else if (/cloudy|overcast|fog/.test(sky)) p += 3;
  return Math.round(p * 10) / 10;
}

export function weatherText(w: WindowWeather): string {
  return `${w.temp}° · wind ${w.wind} mph · ${w.rain}% rain`;
}

// When weather is worth flagging on a tee time. Below these, a time shows plain.
export const RAIN_FLAG = 30; // % chance
export function isWet(h: Hour | undefined): boolean {
  return !!h && h.rain >= RAIN_FLAG;
}
export function isWindy(h: Hour | undefined): boolean {
  return !!h && (h.wind >= 18 || (h.gust ?? 0) >= 25);
}

// The forecast hour for a tee time like "2026-12-12T07:20".
export function hourAt(hours: Hour[], start: string): Hour | undefined {
  const date = start.slice(0, 10);
  const hour = Number(start.slice(11, 13));
  return hours.find((h) => h.date === date && h.hour === hour);
}

// One line for a stretch of hours: "48–56° · dry" or "48–56° · 40% rain · wind 20".
export function rangeText(hours: Hour[]): string | null {
  if (!hours.length) return null;
  const temps = hours.map((h) => h.temp);
  const lo = Math.min(...temps);
  const hi = Math.max(...temps);
  const rain = Math.max(...hours.map((h) => h.rain));
  const wind = Math.max(...hours.map((h) => h.wind));
  const bits = [lo === hi ? `${lo}°` : `${lo}–${hi}°`];
  bits.push(rain >= RAIN_FLAG ? `${rain}% rain` : "dry");
  if (wind >= 13) bits.push(`wind ${wind}`);
  return bits.join(" · ");
}
