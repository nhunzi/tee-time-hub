import Link from "next/link";
import type { TeeTime } from "@/lib/providers";
import { hourAt, isWet, isWindy, type Hour } from "@/lib/weather";

// "7:20a  7:38a  8:05a  +9 more" under a result. Taps go to the course's tee sheet.
// A time gets a blue underline when rain is likely, a dashed one when it's windy,
// and stays plain otherwise.
export function clock(start: string): string {
  const [h, m] = start.slice(11, 16).split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h < 12 ? "a" : "p"}`;
}

export function weatherClass(hours: Hour[], start: string): string {
  const h = hourAt(hours, start);
  return isWet(h) ? " wet" : isWindy(h) ? " windy" : "";
}

export function weatherTitle(hours: Hour[], start: string): string | undefined {
  const h = hourAt(hours, start);
  if (isWet(h)) return `${h!.rain}% chance of rain`;
  if (isWindy(h)) return `Wind ${h!.wind} mph`;
  return undefined;
}

export default function TimeChips({ times, hours, href, watchHref, show = 4 }: { times: TeeTime[]; hours: Hour[]; href: string; watchHref?: string; show?: number }) {
  if (times.length === 0)
    return (
      <div className="times none">
        No open times for your group{watchHref && <> · <Link href={watchHref} className="watch-link">Text me if one opens</Link></>}
      </div>
    );
  return (
    <div className="times">
      {times.slice(0, show).map((t) => (
        <Link key={t.start} data-start={t.start} href={href} className={`time${weatherClass(hours, t.start)}`} title={weatherTitle(hours, t.start)}>
          {clock(t.start)}
        </Link>
      ))}
      {times.length > show && <Link href={href} className="more">+{times.length - show} more</Link>}
    </div>
  );
}
