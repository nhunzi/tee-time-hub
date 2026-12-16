// Daylight as one bar across the golf day (5am to 9pm): dark at night, a soft glow at
// first and last light (enough light to follow a ball), bright between sunrise and sunset.
import type { SunTimes } from "@/lib/sun";

type Props = {
  sun: SunTimes;
  at: (d: Date) => string; // a time in the course's zone, e.g. "4:22p"
  hourOf: (d: Date) => number; // the same time as hours after midnight, e.g. 16.4
};

const START = 5, END = 21;

export default function SunBand({ sun, at, hourOf }: Props) {
  const pos = (d: Date) => Math.min(100, Math.max(0, ((hourOf(d) - START) / (END - START)) * 100));
  const [first, rise, set, last] = [sun.firstLight, sun.sunrise, sun.sunset, sun.lastLight].map(pos);
  const mins = Math.round((sun.lastLight.getTime() - sun.firstLight.getTime()) / 60000);
  const bar = `linear-gradient(90deg, var(--night) ${first}%, var(--dawn) ${rise}%, var(--day) ${rise + 2}%, var(--day) ${set - 2}%, var(--dawn) ${set}%, var(--night) ${last}%)`;
  const ticks = [
    { at: 6, label: "6a" },
    { at: 12, label: "Noon" },
    { at: 18, label: "6p" },
  ];
  return (
    <div className="daybar">
      <p className="daybar-line">
        Light to play <b>{at(sun.firstLight)}–{at(sun.lastLight)}</b>
        <span className="muted"> · {Math.floor(mins / 60)}h {mins % 60}m</span>
      </p>
      <div className="daybar-bar" style={{ background: bar }} role="img" aria-label={`Sunrise ${at(sun.sunrise)}, sunset ${at(sun.sunset)}`}>
        {ticks.map((t) => (
          <span key={t.at} className="daybar-tick" style={{ left: `${((t.at - START) / (END - START)) * 100}%` }} />
        ))}
      </div>
      <div className="daybar-axis">
        {ticks.map((t) => (
          <span key={t.at} style={{ left: `${((t.at - START) / (END - START)) * 100}%` }}>{t.label}</span>
        ))}
      </div>
      <p className="daybar-sun">
        <span><i className="dot rise" />Sunrise <b>{at(sun.sunrise)}</b></span>
        <span><i className="dot set" />Sunset <b>{at(sun.sunset)}</b></span>
      </p>
    </div>
  );
}
