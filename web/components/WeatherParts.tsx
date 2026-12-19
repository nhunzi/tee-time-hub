// Weather pieces in the clubhouse style: an hourly row, an hour-by-hour list, a 7-day list
// with temperature range bars, and a one-line verdict. Server components, no JS.
import { Fragment } from "react";
import type { Day, Hour } from "@/lib/weather";
import { RAIN_FLAG, amountText } from "@/lib/weather";
import { inWindows, type Range, type TimeWindow } from "@/lib/dates";

// Temperature to colour, cold blue through mild green to hot orange-red (°F).
const STOPS: [number, [number, number, number]][] = [
  [10, [74, 111, 165]],
  [32, [111, 168, 201]],
  [50, [127, 176, 140]],
  [65, [217, 180, 74]],
  [80, [223, 138, 61]],
  [95, [196, 85, 58]],
];
export function tempColor(t: number): string {
  if (t <= STOPS[0][0]) return `rgb(${STOPS[0][1]})`;
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    const [t0, c0] = STOPS[i - 1];
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * f)).join(",")})`;
    }
  }
  return `rgb(${STOPS[STOPS.length - 1][1]})`;
}

export const hourLabel = (h: number) => (h === 0 ? "12a" : h === 12 ? "12p" : h > 12 ? `${h - 12}p` : `${h}a`);

type Sky = "clear" | "partly" | "cloudy" | "rain" | "snow" | "storm" | "fog";

// NWS short forecasts ("Chance Light Rain", "Mostly Sunny") to one of a few kinds.
export function skyKind(sky: string): Sky {
  const s = sky.toLowerCase();
  if (/thunder|t-storm/.test(s)) return "storm";
  if (/snow|sleet|flurr|ice|wintry/.test(s)) return "snow";
  if (/rain|shower|drizzle/.test(s)) return "rain";
  if (/fog|haze|mist|smoke/.test(s)) return "fog";
  if (/partly|mostly sunny|mostly clear/.test(s)) return "partly";
  if (/cloud|overcast/.test(s)) return "cloudy";
  return "clear";
}

// Weather icons from Bootstrap Icons (icons.getbootstrap.com, MIT license).
// Each icon is one colour: gold for sun and storms, blue for rain and snow, grey otherwise.
const ICONS: Record<string, string[]> = {
  sun: ["M8 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6m0 1a4 4 0 1 0 0-8 4 4 0 0 0 0 8M8 0a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-1 0v-2A.5.5 0 0 1 8 0m0 13a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-1 0v-2A.5.5 0 0 1 8 13m8-5a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1 0-1h2a.5.5 0 0 1 .5.5M3 8a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1 0-1h2A.5.5 0 0 1 3 8m10.657-5.657a.5.5 0 0 1 0 .707l-1.414 1.415a.5.5 0 1 1-.707-.708l1.414-1.414a.5.5 0 0 1 .707 0m-9.193 9.193a.5.5 0 0 1 0 .707L3.05 13.657a.5.5 0 0 1-.707-.707l1.414-1.414a.5.5 0 0 1 .707 0m9.193 2.121a.5.5 0 0 1-.707 0l-1.414-1.414a.5.5 0 0 1 .707-.707l1.414 1.414a.5.5 0 0 1 0 .707M4.464 4.465a.5.5 0 0 1-.707 0L2.343 3.05a.5.5 0 1 1 .707-.707l1.414 1.414a.5.5 0 0 1 0 .708"],
  moon: ["M6 .278a.77.77 0 0 1 .08.858 7.2 7.2 0 0 0-.878 3.46c0 4.021 3.278 7.277 7.318 7.277q.792-.001 1.533-.16a.79.79 0 0 1 .81.316.73.73 0 0 1-.031.893A8.35 8.35 0 0 1 8.344 16C3.734 16 0 12.286 0 7.71 0 4.266 2.114 1.312 5.124.06A.75.75 0 0 1 6 .278M4.858 1.311A7.27 7.27 0 0 0 1.025 7.71c0 4.02 3.279 7.276 7.319 7.276a7.32 7.32 0 0 0 5.205-2.162q-.506.063-1.029.063c-4.61 0-8.343-3.714-8.343-8.29 0-1.167.242-2.278.681-3.286"],
  partly: ["M7 8a3.5 3.5 0 0 1 3.5 3.555.5.5 0 0 0 .624.492A1.503 1.503 0 0 1 13 13.5a1.5 1.5 0 0 1-1.5 1.5H3a2 2 0 1 1 .1-3.998.5.5 0 0 0 .51-.375A3.5 3.5 0 0 1 7 8m4.473 3a4.5 4.5 0 0 0-8.72-.99A3 3 0 0 0 3 16h8.5a2.5 2.5 0 0 0 0-5z", "M10.5 1.5a.5.5 0 0 0-1 0v1a.5.5 0 0 0 1 0zm3.743 1.964a.5.5 0 1 0-.707-.707l-.708.707a.5.5 0 0 0 .708.708zm-7.779-.707a.5.5 0 0 0-.707.707l.707.708a.5.5 0 1 0 .708-.708zm1.734 3.374a2 2 0 1 1 3.296 2.198q.3.423.516.898a3 3 0 1 0-4.84-3.225q.529.017 1.028.129m4.484 4.074c.6.215 1.125.59 1.522 1.072a.5.5 0 0 0 .039-.742l-.707-.707a.5.5 0 0 0-.854.377M14.5 6.5a.5.5 0 0 0 0 1h1a.5.5 0 0 0 0-1z"],
  partlyNight: ["M7 8a3.5 3.5 0 0 1 3.5 3.555.5.5 0 0 0 .625.492A1.503 1.503 0 0 1 13 13.5a1.5 1.5 0 0 1-1.5 1.5H3a2 2 0 1 1 .1-3.998.5.5 0 0 0 .509-.375A3.5 3.5 0 0 1 7 8m4.473 3a4.5 4.5 0 0 0-8.72-.99A3 3 0 0 0 3 16h8.5a2.5 2.5 0 0 0 0-5z", "M11.286 1.778a.5.5 0 0 0-.565-.755 4.595 4.595 0 0 0-3.18 5.003 5.5 5.5 0 0 1 1.055.209A3.6 3.6 0 0 1 9.83 2.617a4.593 4.593 0 0 0 4.31 5.744 3.58 3.58 0 0 1-2.241.634q.244.477.394 1a4.59 4.59 0 0 0 3.624-2.04.5.5 0 0 0-.565-.755 3.593 3.593 0 0 1-4.065-5.422z"],
  cloudy: ["M16 7.5a2.5 2.5 0 0 1-1.456 2.272 3.5 3.5 0 0 0-.65-.824 1.5 1.5 0 0 0-.789-2.896.5.5 0 0 1-.627-.421 3 3 0 0 0-5.22-1.625 5.6 5.6 0 0 0-1.276.088 4.002 4.002 0 0 1 7.392.91A2.5 2.5 0 0 1 16 7.5", "M7 5a4.5 4.5 0 0 1 4.473 4h.027a2.5 2.5 0 0 1 0 5H3a3 3 0 0 1-.247-5.99A4.5 4.5 0 0 1 7 5m3.5 4.5a3.5 3.5 0 0 0-6.89-.873.5.5 0 0 1-.51.375A2 2 0 1 0 3 13h8.5a1.5 1.5 0 1 0-.376-2.953.5.5 0 0 1-.624-.492z"],
  rain: ["M4.158 12.025a.5.5 0 0 1 .316.633l-.5 1.5a.5.5 0 0 1-.948-.316l.5-1.5a.5.5 0 0 1 .632-.317m3 0a.5.5 0 0 1 .316.633l-1 3a.5.5 0 0 1-.948-.316l1-3a.5.5 0 0 1 .632-.317m3 0a.5.5 0 0 1 .316.633l-.5 1.5a.5.5 0 0 1-.948-.316l.5-1.5a.5.5 0 0 1 .632-.317m3 0a.5.5 0 0 1 .316.633l-1 3a.5.5 0 1 1-.948-.316l1-3a.5.5 0 0 1 .632-.317m.247-6.998a5.001 5.001 0 0 0-9.499-1.004A3.5 3.5 0 1 0 3.5 11H13a3 3 0 0 0 .405-5.973M8.5 2a4 4 0 0 1 3.976 3.555.5.5 0 0 0 .5.445H13a2 2 0 0 1 0 4H3.5a2.5 2.5 0 1 1 .605-4.926.5.5 0 0 0 .596-.329A4 4 0 0 1 8.5 2"],
  snow: ["M13.405 4.277a5.001 5.001 0 0 0-9.499-1.004A3.5 3.5 0 1 0 3.5 10.25H13a3 3 0 0 0 .405-5.973M8.5 1.25a4 4 0 0 1 3.976 3.555.5.5 0 0 0 .5.445H13a2 2 0 0 1-.001 4H3.5a2.5 2.5 0 1 1 .605-4.926.5.5 0 0 0 .596-.329A4 4 0 0 1 8.5 1.25M2.625 11.5a.25.25 0 0 1 .25.25v.57l.501-.287a.25.25 0 0 1 .248.434l-.495.283.495.283a.25.25 0 0 1-.248.434l-.501-.286v.569a.25.25 0 1 1-.5 0v-.57l-.501.287a.25.25 0 0 1-.248-.434l.495-.283-.495-.283a.25.25 0 0 1 .248-.434l.501.286v-.569a.25.25 0 0 1 .25-.25m2.75 2a.25.25 0 0 1 .25.25v.57l.501-.287a.25.25 0 0 1 .248.434l-.495.283.495.283a.25.25 0 0 1-.248.434l-.501-.286v.569a.25.25 0 1 1-.5 0v-.57l-.501.287a.25.25 0 0 1-.248-.434l.495-.283-.495-.283a.25.25 0 0 1 .248-.434l.501.286v-.569a.25.25 0 0 1 .25-.25m5.5 0a.25.25 0 0 1 .25.25v.57l.501-.287a.25.25 0 0 1 .248.434l-.495.283.495.283a.25.25 0 0 1-.248.434l-.501-.286v.569a.25.25 0 1 1-.5 0v-.57l-.501.287a.25.25 0 0 1-.248-.434l.495-.283-.495-.283a.25.25 0 0 1 .248-.434l.501.286v-.569a.25.25 0 0 1 .25-.25m-2.75-2a.25.25 0 0 1 .25.25v.57l.501-.287a.25.25 0 0 1 .248.434l-.495.283.495.283a.25.25 0 0 1-.248.434l-.501-.286v.569a.25.25 0 1 1-.5 0v-.57l-.501.287a.25.25 0 0 1-.248-.434l.495-.283-.495-.283a.25.25 0 0 1 .248-.434l.501.286v-.569a.25.25 0 0 1 .25-.25m5.5 0a.25.25 0 0 1 .25.25v.57l.501-.287a.25.25 0 0 1 .248.434l-.495.283.495.283a.25.25 0 0 1-.248.434l-.501-.286v.569a.25.25 0 1 1-.5 0v-.57l-.501.287a.25.25 0 0 1-.248-.434l.495-.283-.495-.283a.25.25 0 0 1 .248-.434l.501.286v-.569a.25.25 0 0 1 .25-.25"],
  storm: ["M2.658 11.026a.5.5 0 0 1 .316.632l-.5 1.5a.5.5 0 1 1-.948-.316l.5-1.5a.5.5 0 0 1 .632-.316m9.5 0a.5.5 0 0 1 .316.632l-.5 1.5a.5.5 0 1 1-.948-.316l.5-1.5a.5.5 0 0 1 .632-.316m-7.5 1.5a.5.5 0 0 1 .316.632l-.5 1.5a.5.5 0 1 1-.948-.316l.5-1.5a.5.5 0 0 1 .632-.316m9.5 0a.5.5 0 0 1 .316.632l-.5 1.5a.5.5 0 1 1-.948-.316l.5-1.5a.5.5 0 0 1 .632-.316m-.753-8.499a5.001 5.001 0 0 0-9.499-1.004A3.5 3.5 0 1 0 3.5 10H13a3 3 0 0 0 .405-5.973M8.5 1a4 4 0 0 1 3.976 3.555.5.5 0 0 0 .5.445H13a2 2 0 0 1 0 4H3.5a2.5 2.5 0 1 1 .605-4.926.5.5 0 0 0 .596-.329A4 4 0 0 1 8.5 1M7.053 11.276A.5.5 0 0 1 7.5 11h1a.5.5 0 0 1 .474.658l-.28.842H9.5a.5.5 0 0 1 .39.812l-2 2.5a.5.5 0 0 1-.875-.433L7.36 14H6.5a.5.5 0 0 1-.447-.724z"],
  fog: ["M8.5 4a4 4 0 0 0-3.8 2.745.5.5 0 1 1-.949-.313 5.002 5.002 0 0 1 9.654.595A3 3 0 0 1 13 13H.5a.5.5 0 0 1 0-1H13a2 2 0 0 0 .001-4h-.026a.5.5 0 0 1-.5-.445A4 4 0 0 0 8.5 4M0 8.5A.5.5 0 0 1 .5 8h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m0 2a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5"],
};
const TINT: Record<string, string> = { sun: "ic-gold", partly: "ic-gold", storm: "ic-gold", rain: "ic-blue", snow: "ic-blue" };

export function SkyIcon({ sky, night = false, size = 22, rain }: { sky: string; night?: boolean; size?: number; rain?: number }) {
  const raw = skyKind(sky);
  // Under a 20% chance, rain or snow isn't likely: draw the clouds, not the drops.
  const k = rain != null && rain < 20 && (raw === "rain" || raw === "snow" || raw === "storm") ? "cloudy" : raw;
  const key = k === "clear" ? (night ? "moon" : "sun") : k === "partly" ? (night ? "partlyNight" : "partly") : k;
  return (
    <svg className={"sky " + (TINT[key] ?? "ic-grey")} width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-label={sky} role="img">
      {(ICONS[key] ?? ICONS.fog).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

// Wind arrow points where the wind blows TO (NWS gives where it comes FROM).
const DIRS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export function WindArrow({ dir }: { dir: string }) {
  const i = DIRS.indexOf(dir);
  if (i < 0) return null;
  return (
    <svg className="wind-arrow" width="12" height="12" viewBox="0 0 12 12" style={{ transform: `rotate(${i * 22.5 + 180}deg)` }} aria-label={`from the ${dir}`} role="img">
      <path d="M6 1.5v9M3 4.5 6 1.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Mark the searched hours only when they're a real slice of the day. With no time picked
// (or most of the day picked) every column would be tinted, which marks nothing.
export function markedHours(hours: Hour[], windows: TimeWindow[] | Range): Set<number> {
  const on = hours.filter((h) => inWindows(h.hour, windows)).map((h) => h.hour);
  return on.length > 0 && on.length <= hours.length * 0.6 ? new Set(on) : new Set();
}

// Results page "Hourly": a compact strip in the same style as the course page list:
// time, sky, temperature, and the rain chance when it matters. Searched hours are tinted.
export function HourlyRow({ hours, windows, night, sunset }: { hours: Hour[]; windows: TimeWindow[] | Range; night?: (h: number) => boolean; sunset?: { after: number; label: string } }) {
  const marked = markedHours(hours, windows);
  const wet = hours.some((h) => h.rain >= 20); // no empty rain line on a dry day
  return (
    <div className="hstrip" role="list">
      {hours.map((h) => [
        <div key={h.hour} role="listitem" className={`hs${marked.has(h.hour) ? " in" : ""}`}>
          <span className="hs-time">{hourLabel(h.hour)}</span>
          <SkyIcon sky={h.sky} rain={h.rain} night={night ? night(h.hour) : h.hour < 7 || h.hour >= 18} />
          <span className="hs-temp">{h.temp}°</span>
          {wet && <span className="hs-rain">{h.rain >= 20 ? `${h.rain}%` : ""}</span>}
        </div>,
        sunset && h.hour === sunset.after && (
          <div key="sunset" role="listitem" className="hs hs-sun">
            <span className="hs-time">{sunset.label.replace(/\s?[ap]m?$/i, "")}</span>
            <i aria-hidden="true" />
            <span className="hs-sunword">Sunset</span>
          </div>
        ),
      ])}
    </div>
  );
}

// Course page: one row per hour, like a scorecard. Time, sky, temperature, a rain bar
// with its chance, and wind. Sunrise and sunset sit as thin lines between the hours they
// fall in; hours without enough light to play are faded; the searched hours are tinted.
export type SunLine = { at: number; label: string }; // at = hours after midnight, e.g. 16.4
export function HourList({ hours, windows, lines = [], light, day }: { hours: Hour[]; windows: TimeWindow[] | Range; lines?: SunLine[]; light?: { from: number; to: number }; day?: { from: number; to: number } }) {
  const marked = markedHours(hours, windows);
  const dark = (h: number) => !!light && (h + 1 <= light.from || h >= light.to);
  // Moon icon for hours wholly before sunrise or after sunset.
  const night = (h: number) => (day ? h + 1 <= day.from || h >= day.to : h < 7 || h >= 18);
  return (
    <div className="hlist" role="list">
      {hours.map((h) => (
        <Fragment key={h.hour}>
          <div role="listitem" className={`hl${marked.has(h.hour) ? " in" : ""}${dark(h.hour) ? " dark" : ""}`}>
            <span className="hl-time">{hourLabel(h.hour)}</span>
            <SkyIcon sky={h.sky} rain={h.rain} night={night(h.hour)} />
            <span className="hl-temp">{h.temp}°</span>
            <span className="hl-rain" aria-label={`${h.rain}% chance of rain`}>
              {/* No bar under 10%: a dry day reads as clean rows, not a column of empty tracks. */}
              <span className="hl-bar">{h.rain >= 10 && <i style={{ width: `${h.rain}%` }} />}</span>
              <span className="hl-pct">{h.rain >= 10 ? `${h.rain}%` : ""}</span>
            </span>
            <span className="hl-wind">
              <WindArrow dir={h.dir} />
              {h.wind} mph
            </span>
          </div>
          {lines.filter((l) => Math.floor(l.at) === h.hour).map((l) => (
            <div key={l.label} className="hl-sun" role="listitem">{l.label}</div>
          ))}
        </Fragment>
      ))}
    </div>
  );
}


// One plain line: when is it best to be out there today.
export function verdict(hours: Hour[], lastHour = 18): string | null {
  const hs = hours.filter((h) => h.hour >= 7 && h.hour <= lastHour);
  if (hs.length < 3) return null;
  const maxRain = Math.max(...hs.map((h) => h.rain));
  const hottest = hs.reduce((a, b) => (b.temp > a.temp ? b : a));
  const hi = Math.abs(hottest.feels - hottest.temp) >= 3 ? `${hottest.temp}° (feels ${hottest.feels}°)` : `${hottest.temp}°`;
  const windy = Math.max(...hs.map((h) => h.wind));
  const windText = windy >= 18 ? `windy, up to ${windy} mph` : windy >= 10 ? `wind up to ${windy} mph` : "calm";
  const amt = amountText(hs);
  const total = amt ? ` ${amt[0].toUpperCase()}${amt.slice(1)} forecast ${hourLabel(hs[0].hour)}–${hourLabel(hs[hs.length - 1].hour + 1)}.` : "";
  if (maxRain < 20) return `Dry all day · high ${hi} · ${windText}.${total}`;
  // Driest 3-hour stretch (fewest rain chances, then least wind).
  let best = 0, bestCost = Infinity;
  for (let i = 0; i + 3 <= hs.length; i++) {
    const run = hs.slice(i, i + 3);
    const cost = Math.max(...run.map((h) => h.rain)) * 10 + Math.max(...run.map((h) => h.wind));
    if (cost < bestCost) [best, bestCost] = [i, cost];
  }
  const run = hs.slice(best, best + 3);
  const minRain = Math.min(...hs.map((h) => h.rain));
  if (minRain >= 50) return `Wet day: ${minRain}–${maxRain}% chance of rain all day · high ${hi} · ${windText}.${total}`;
  const r = Math.max(...run.map((h) => h.rain));
  const t = Math.round(run.reduce((s, h) => s + h.temp, 0) / run.length);
  const w = Math.max(...run.map((h) => h.wind));
  return `Driest stretch ${hourLabel(run[0].hour)}–${hourLabel(run[2].hour + 1)} · ${t}°, ${r < 20 ? "dry" : `${r}% rain`}, ${w >= 13 ? `wind ${w} mph` : "light wind"}. Rain up to ${maxRain}% at other times.${total}`;
}
