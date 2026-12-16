// Weather pieces in the clubhouse style: an hourly row, an hour-by-hour list, a 7-day list
// with temperature range bars, and a one-line verdict. Server components, no JS.
import { Fragment } from "react";
import type { Day, Hour } from "@/lib/weather";
import { RAIN_FLAG } from "@/lib/weather";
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

// Thin-line icons drawn for this site (not emoji, not a stock set).
// Weather icons: shapes from Lucide (lucide.dev, ISC license). Thin grey outline,
// with color only on the part that carries meaning: gold sun and lightning, blue rain and snow.
const CLOUD_TOP = "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242";
export function SkyIcon({ sky, night = false, size = 22, rain }: { sky: string; night?: boolean; size?: number; rain?: number }) {
  const raw = skyKind(sky);
  // Under a 20% chance, rain or snow isn't likely: draw the clouds, not the drops.
  const k = rain != null && rain < 20 && (raw === "rain" || raw === "snow" || raw === "storm") ? "cloudy" : raw;
  const moon = <path className="ic-line" d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />;
  let body;
  if (k === "clear")
    body = night ? moon : (
      <g className="ic-sun">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </g>
    );
  else if (k === "partly")
    body = night ? (
      <>
        <path className="ic-line" d="M13 16a3 3 0 0 1 0 6H7a5 5 0 1 1 4.9-6z" />
        <path className="ic-line" d="M18.376 14.512a6 6 0 0 0 3.461-4.127c.148-.625-.659-.97-1.248-.714a4 4 0 0 1-5.259-5.26c.255-.589-.09-1.395-.716-1.248a6 6 0 0 0-4.594 5.36" />
      </>
    ) : (
      <>
        <path className="ic-sun" d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.947 12.65a4 4 0 0 0-5.925-4.128" />
        <path className="ic-line" d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6" />
      </>
    );
  else if (k === "cloudy") body = <path className="ic-line" d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9" />;
  else if (k === "rain") body = <><path className="ic-line" d={CLOUD_TOP} /><path className="ic-rain" d="M16 14v6M8 14v6M12 16v6" /></>;
  else if (k === "snow") body = <><path className="ic-line" d={CLOUD_TOP} /><path className="ic-snow" d="M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01" /></>;
  else if (k === "storm") body = <><path className="ic-line" d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973" /><path className="ic-sun" d="m13 12-3 5h4l-3 5" /></>;
  else body = <><path className="ic-line" d={CLOUD_TOP} /><path className="ic-fog" d="M16 17H7M17 21H9" /></>;
  return (
    <svg className="sky" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-label={sky} role="img">
      {body}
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
export function HourlyRow({ hours, windows, night }: { hours: Hour[]; windows: TimeWindow[] | Range; night?: (h: number) => boolean }) {
  const marked = markedHours(hours, windows);
  return (
    <div className="hstrip" role="list">
      {hours.map((h) => (
        <div key={h.hour} role="listitem" className={`hs${marked.has(h.hour) ? " in" : ""}`}>
          <span className="hs-time">{hourLabel(h.hour)}</span>
          <SkyIcon sky={h.sky} rain={h.rain} night={night ? night(h.hour) : h.hour < 7 || h.hour >= 18} />
          <span className="hs-temp">{h.temp}°</span>
          <span className="hs-rain">{h.rain >= 20 ? `${h.rain}%` : ""}</span>
        </div>
      ))}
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
  if (maxRain < 20) return `Dry all day · high ${hi} · ${windText}.`;
  // Driest 3-hour stretch (fewest rain chances, then least wind).
  let best = 0, bestCost = Infinity;
  for (let i = 0; i + 3 <= hs.length; i++) {
    const run = hs.slice(i, i + 3);
    const cost = Math.max(...run.map((h) => h.rain)) * 10 + Math.max(...run.map((h) => h.wind));
    if (cost < bestCost) [best, bestCost] = [i, cost];
  }
  const run = hs.slice(best, best + 3);
  const minRain = Math.min(...hs.map((h) => h.rain));
  if (minRain >= 50) return `Wet day: ${minRain}–${maxRain}% chance of rain all day · high ${hi} · ${windText}.`;
  const r = Math.max(...run.map((h) => h.rain));
  const t = Math.round(run.reduce((s, h) => s + h.temp, 0) / run.length);
  const w = Math.max(...run.map((h) => h.wind));
  return `Driest stretch ${hourLabel(run[0].hour)}–${hourLabel(run[2].hour + 1)} · ${t}°, ${r < 20 ? "dry" : `${r}% rain`}, ${w >= 13 ? `wind ${w} mph` : "light wind"}. Rain up to ${maxRain}% at other times.`;
}
