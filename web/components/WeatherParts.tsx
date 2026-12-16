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
export function SkyIcon({ sky, night = false, size = 22, rain }: { sky: string; night?: boolean; size?: number; rain?: number }) {
  const raw = skyKind(sky);
  // Under a 20% chance, rain or snow isn't likely: draw the clouds, not the drops.
  const k = rain != null && rain < 20 && (raw === "rain" || raw === "snow" || raw === "storm") ? "cloudy" : raw;
  const sun = night ? (
    <path d="M14.5 4.5a6 6 0 1 0 5 8.6 5 5 0 0 1-5-8.6z" className="ic-moon" />
  ) : (
    <>
      <circle cx="12" cy="12" r="4" className="ic-sun" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" className="ic-rays" />
    </>
  );
  const cloud = <path d="M7 18h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 7 9.5 4.3 4.3 0 0 0 7 18z" className="ic-cloud" />;
  const small = <path d="M8 15h8.5a3 3 0 0 0 .3-6A4.5 4.5 0 0 0 8.4 8.6 3.2 3.2 0 0 0 8 15z" className="ic-cloud" />;
  let body;
  if (k === "clear") body = sun;
  else if (k === "partly")
    body = night ? (
      <>
        <path d="M15 3.5a4.5 4.5 0 1 0 4 6.5 3.8 3.8 0 0 1-4-6.5z" className="ic-moon" />
        <path d="M6 20h9a3.2 3.2 0 0 0 .3-6.4A4.6 4.6 0 0 0 6.3 13 3.5 3.5 0 0 0 6 20z" className="ic-cloud" />
      </>
    ) : (
      <>
        <circle cx="9" cy="8.5" r="3" className="ic-sun" />
        <path d="M9 2.5v1.3M3 8.5h1.3M4.8 4.3l.9.9M13.2 4.3l-.9.9" className="ic-rays" />
        <path d="M8 20h9a3.2 3.2 0 0 0 .3-6.4A4.6 4.6 0 0 0 8.3 13 3.5 3.5 0 0 0 8 20z" className="ic-cloud" />
      </>
    );
  else if (k === "cloudy") body = cloud;
  else if (k === "rain") body = <>{small}<path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3" className="ic-rain" /></>;
  else if (k === "snow") body = <>{small}<path d="M9 19h.01M13 20h.01M17 19h.01M11 22h.01M15 22h.01" className="ic-snow" /></>;
  else if (k === "storm") body = <>{small}<path d="M12.5 16l-2 3.5h3l-2 3.5" className="ic-bolt" /></>;
  else body = <path d="M4 9h16M3 13h18M5 17h14" className="ic-fog" />;
  return (
    <svg className="sky" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-label={sky} role="img">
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

// Hour by hour: time, sky, temperature, rain chance when it matters, and (optionally) wind.
export function HourlyRow({ hours, windows, wind = false, night }: { hours: Hour[]; windows: TimeWindow[] | Range; wind?: boolean; night?: (h: number) => boolean }) {
  const marked = markedHours(hours, windows);
  // Show "feels like" only when it differs from the thermometer somewhere in the row.
  const feels = hours.some((h) => Math.abs(h.feels - h.temp) >= 3);
  return (
    <div className="hourly" role="list">
      {/* The first hour names its small rows ("feels 25°", "3 mph"); the rest show numbers only.
          (A separate label column left an empty block at the left of the row.) */}
      {hours.map((h, i) => (
        <div key={h.hour} role="listitem" className={`hr${marked.has(h.hour) ? " in" : ""}`}>
          <span className="hr-time">{hourLabel(h.hour)}</span>
          <SkyIcon sky={h.sky} rain={h.rain} night={night ? night(h.hour) : h.hour < 7 || h.hour >= 18} />
          <span className="hr-temp">{h.temp}°</span>
          {feels && <span className={`hr-feels${Math.abs(h.feels - h.temp) >= 3 ? " diff" : ""}`}>{i === 0 && <small>feels </small>}{h.feels}°</span>}
          <span className="hr-heat" style={{ background: tempColor(h.temp) }} />
          <span className={`hr-rain${h.rain >= RAIN_FLAG ? " wet" : ""}`}>{h.rain >= 20 ? `${h.rain}%` : ""}</span>
          {wind && (
            <span className="hr-wind">
              <WindArrow dir={h.dir} />
              {h.wind}
              {i === 0 && <small> mph</small>}
            </span>
          )}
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

// Seven days with low-to-high bars on one shared scale, so warmer days stand out.
export function DayList({ days, todayLabel }: { days: Day[]; todayLabel: (d: string) => string }) {
  const ds = days.filter((d) => d.high != null || d.low != null).slice(0, 7);
  if (!ds.length) return null;
  const lows = ds.map((d) => d.low ?? d.high!), highs = ds.map((d) => d.high ?? d.low!);
  const min = Math.min(...lows), max = Math.max(...highs), span = Math.max(1, max - min);
  return (
    <ol className="days">
      {ds.map((d, i) => {
        const lo = lows[i], hi = highs[i];
        return (
          <li key={d.date}>
            <span className="d-name">{todayLabel(d.date)}</span>
            <SkyIcon sky={d.sky} rain={d.rain} size={20} />
            <span className={`d-rain${d.rain >= RAIN_FLAG ? " wet" : ""}`}>{d.rain >= 20 ? `${d.rain}%` : ""}</span>
            <span className="d-lo">{lo}°</span>
            <span className="d-bar"><i style={{ left: `${((lo - min) / span) * 100}%`, right: `${((max - hi) / span) * 100}%`, background: `linear-gradient(to right, ${tempColor(lo)}, ${tempColor(hi)})` }} /></span>
            <span className="d-hi">{hi}°</span>
          </li>
        );
      })}
    </ol>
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
