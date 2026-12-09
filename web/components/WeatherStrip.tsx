import type { Hour } from "@/lib/weather";
import { RAIN_FLAG } from "@/lib/weather";
import { inWindows, type TimeWindow } from "@/lib/dates";

// The day at a glance, above the results: temperature and chance of rain by hour,
// with the searched hours highlighted. Weather changes more through the day than
// between nearby courses, so it lives here once instead of on every card.
export default function WeatherStrip({ hours, windows, place }: { hours: Hour[]; windows: TimeWindow[]; place: string }) {
  if (hours.length < 3) return null;
  const label = (h: number) => (h === 12 ? "12p" : h > 12 ? `${h - 12}p` : `${h}a`);
  return (
    <figure className="strip">
      <div className="strip-hours">
        {hours.map((h) => (
          <div key={h.hour} className={`strip-hour${inWindows(h.hour, windows) ? " in" : ""}`}>
            <span className="strip-t">{h.temp}°</span>
            <span className="strip-bar" title={`${h.rain}% chance of rain`}>
              <i style={{ height: `${h.rain < 10 ? 0 : h.rain}%` }} className={h.rain >= RAIN_FLAG ? "wet" : undefined} />
            </span>
            <span className="strip-r">{h.rain >= 10 ? `${h.rain}%` : ""}</span>
            <span className="strip-h">{label(h.hour)}</span>
          </div>
        ))}
      </div>
      <figcaption className="small muted">
        Rain chance by hour near {place}. Blue line under a tee time: rain likely.
      </figcaption>
    </figure>
  );
}
