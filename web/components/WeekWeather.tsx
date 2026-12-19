// The course page's weather in one list: seven days, one row each. The day you searched
// is open and shows its hours; tapping another day opens that one instead (only one
// is open at a time). No JavaScript: plain <details> elements sharing a name.
import { HourList, SkyIcon, tempColor, type SunLine } from "./WeatherParts";
import type { Hour } from "@/lib/weather";
import type { Range, TimeWindow } from "@/lib/dates";

export type WeekDay = {
  date: string;
  label: string; // "Today", "Thu, Dec 17"
  sky: string;
  rain: number;
  amount: string; // forecast amount over golf hours, e.g. '0.3"'
  low: number;
  high: number;
  summary: string | null; // one-line verdict for the day's golf hours
  hours: Hour[];
  lines: SunLine[];
  light?: { from: number; to: number };
  day?: { from: number; to: number };
};

export default function WeekWeather({ days, open, windows }: { days: WeekDay[]; open: string; windows: TimeWindow[] | Range }) {
  if (!days.length) return null;
  const min = Math.min(...days.map((d) => d.low)), max = Math.max(...days.map((d) => d.high)), span = Math.max(1, max - min);
  return (
    <div className="week">
      {days.map((d) => (
        <details key={d.date} name="wx-day" open={d.date === open} className="wk">
          <summary className="wk-row">
            <span className="wk-name">{d.label}</span>
            <SkyIcon sky={d.sky} rain={d.rain} size={22} />
            <span className="wk-rain">{d.rain >= 20 ? `${d.rain}%` : ""}{d.amount && (d.rain >= 20 || !d.amount.startsWith("<")) && <small>{d.amount}</small>}</span>
            <span className="wk-lo">{d.low}°</span>
            <span className="wk-bar">
              <i style={{ left: `${((d.low - min) / span) * 100}%`, right: `${((max - d.high) / span) * 100}%`, background: `linear-gradient(to right, ${tempColor(d.low)}, ${tempColor(d.high)})` }} />
            </span>
            <span className="wk-hi">{d.high}°</span>
            <span className="wk-chev" aria-hidden="true" />
          </summary>
          <div className="wk-body">
            {d.summary && <p className="wk-summary">{d.summary}</p>}
            {d.hours.length ? (
              <HourList hours={d.hours} windows={d.date === open ? windows : []} lines={d.lines} light={d.light} day={d.day} />
            ) : (
              <p className="muted wk-none">The hour-by-hour forecast for this day isn&apos;t out yet.</p>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
