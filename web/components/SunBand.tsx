// Daylight as a picture: a band from night to day and back, with the times golfers care about.
// First light and last light are when there is enough light to follow a ball.
import type { SunTimes } from "@/lib/sun";

type Props = {
  sun: SunTimes;
  at: (d: Date) => string; // format a time in the course's zone, e.g. "4:22p"
  hourOf: (d: Date) => number; // local hour with fraction, e.g. 16.37
  now?: number; // local hour now, if the day is today
};

export default function SunBand({ sun, at, hourOf, now }: Props) {
  const fl = hourOf(sun.firstLight);
  const sr = hourOf(sun.sunrise);
  const ss = hourOf(sun.sunset);
  const ll = hourOf(sun.lastLight);
  const start = fl - 1;
  const end = ll + 1;
  const pos = (h: number) => `${Math.max(0, Math.min(100, ((h - start) / (end - start)) * 100)).toFixed(1)}%`;
  const night = "#26324a";
  const dusk = "#d9895b";
  const day = "#f3d77a";
  const band = `linear-gradient(90deg, ${night} 0%, ${night} ${pos(fl - 0.25)}, ${dusk} ${pos(sr)}, ${day} ${pos(sr + 0.6)}, ${day} ${pos(ss - 0.6)}, ${dusk} ${pos(ss)}, ${night} ${pos(ll + 0.25)}, ${night} 100%)`;

  return (
    <div className="sunband">
      <div className="sunband-bar" style={{ background: band }} role="img" aria-label={`Sunrise ${at(sun.sunrise)}, sunset ${at(sun.sunset)}`}>
        <i className="sunband-tick" style={{ left: pos(fl) }} />
        <i className="sunband-tick" style={{ left: pos(ll) }} />
        {now !== undefined && now > start && now < end && <i className="sunband-now" style={{ left: pos(now) }} title="Now" />}
      </div>
      <div className="sunband-times">
        <div>
          <span>Sunrise</span>
          <b>{at(sun.sunrise)}</b>
          <small>First light {at(sun.firstLight)}</small>
        </div>
        <div className="end">
          <span>Sunset</span>
          <b>{at(sun.sunset)}</b>
          <small>Last light {at(sun.lastLight)}</small>
        </div>
      </div>
    </div>
  );
}
