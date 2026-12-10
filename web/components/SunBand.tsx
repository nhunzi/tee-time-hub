// Daylight: four times with small drawn icons. First light and last light are when
// there is enough light to follow a ball.
import type { SunTimes } from "@/lib/sun";

type Props = {
  sun: SunTimes;
  at: (d: Date) => string; // format a time in the course's zone, e.g. "4:22p"
};

const GOLD = "#e0a73a";
const NIGHT = "#33415e";

function Horizon() {
  return <path d="M3 19h22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />;
}

function Icon({ kind }: { kind: "first" | "rise" | "set" | "last" }) {
  return (
    <svg viewBox="0 0 28 24" width="30" height="26" aria-hidden="true">
      {kind === "first" && (
        <>
          <path d="M8 19a6 6 0 0 1 12 0" fill="none" stroke={GOLD} strokeWidth="1.6" opacity="0.55" />
          <path d="M14 7v2M6.5 10.5l1.4 1.4M21.5 10.5l-1.4 1.4" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
        </>
      )}
      {kind === "rise" && (
        <>
          <path d="M8 19a6 6 0 0 1 12 0Z" fill={GOLD} />
          <path d="M14 3v6M11.5 5.5 14 3l2.5 2.5" fill="none" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === "set" && (
        <>
          <path d="M8 19a6 6 0 0 1 12 0Z" fill="#d9774a" />
          <path d="M14 3v6M11.5 6.5 14 9l2.5-2.5" fill="none" stroke="#d9774a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === "last" && (
        <>
          <path d="M17 6.5a6 6 0 1 0 4.5 8.5A5 5 0 0 1 17 6.5Z" fill={NIGHT} />
          <circle cx="8" cy="7" r="0.9" fill={NIGHT} />
          <circle cx="5.5" cy="12" r="0.7" fill={NIGHT} />
        </>
      )}
      <Horizon />
    </svg>
  );
}

export default function SunBand({ sun, at }: Props) {
  const items = [
    { kind: "first" as const, time: sun.firstLight, label: "First light" },
    { kind: "rise" as const, time: sun.sunrise, label: "Sunrise" },
    { kind: "set" as const, time: sun.sunset, label: "Sunset" },
    { kind: "last" as const, time: sun.lastLight, label: "Last light" },
  ];
  return (
    <ul className="suntimes">
      {items.map((i) => (
        <li key={i.kind} className={i.kind}>
          <Icon kind={i.kind} />
          <b>{at(i.time)}</b>
          <span>{i.label}</span>
        </li>
      ))}
    </ul>
  );
}
