import Link from "next/link";
import type { TeeTime } from "@/lib/providers";

// "7:20  7:38  8:05  +9 more" under a result. Taps go to the course's tee sheet.
export function clock(start: string): string {
  const [h, m] = start.slice(11, 16).split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h < 12 ? "a" : "p"}`;
}

export default function TimeChips({ times, href, show = 4 }: { times: TeeTime[]; href: string; show?: number }) {
  if (times.length === 0) return <div className="times none">No open times in this window for your group</div>;
  return (
    <div className="times">
      {times.slice(0, show).map((t) => (
        <Link key={t.start} href={href} className="time">{clock(t.start)}</Link>
      ))}
      {times.length > show && <Link href={href} className="more">+{times.length - show} more</Link>}
    </div>
  );
}
