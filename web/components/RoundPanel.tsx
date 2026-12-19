"use client";
// Desktop results sidebar: the search, editable in place. Each change updates the
// URL and the list reloads, so there's no separate edit screen to go to and back from.
import { useRouter } from "next/navigation";
import RangeSlider from "./RangeSlider";
import { saveStart } from "./startCookie";
import type { Range } from "@/lib/dates";

type Props = {
  query: string; // the current search as a query string
  origins: { key: string; label: string }[];
  origin: string | null; // origin key, "here" for your location, null if none
  range: Range;
  players: number;
  holes: number | null;
  maxPrice: number | null;
  maxDrive: number | null;
};

const PRICES = [30, 40, 50, 60, 80, 100];
const DRIVES = [15, 20, 30, 45, 60];

export default function RoundPanel({ query, origins, origin, range, players, holes, maxPrice, maxDrive }: Props) {
  const router = useRouter();
  const go = (change: Record<string, string | null>) => {
    const q = new URLSearchParams(query);
    for (const [k, v] of Object.entries(change)) (v ? q.set(k, v) : q.delete(k));
    q.delete("full"); // a new search starts on the open courses
    router.push(`/results?${q}`, { scroll: false });
  };

  const locate = () =>
    navigator.geolocation?.getCurrentPosition((pos) => {
      const lat = pos.coords.latitude.toFixed(3), lng = pos.coords.longitude.toFixed(3);
      saveStart({ lat: Number(lat), lng: Number(lng) });
      go({ o: null, lat, lng });
    });

  return (
    <div className="round">
      <label htmlFor="rp-from">From</label>
      <select
        id="rp-from"
        value={origin ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "locate") return locate();
          if (!v || v === "here") return;
          saveStart(v);
          go({ o: v, lat: null, lng: null });
        }}
      >
        {!origin && <option value="">Pick a start</option>}
        {origin === "here" && <option value="here">My location</option>}
        <option value="locate">Use my location</option>
        {origins.map((o) => (
          <option key={o.key} value={o.key}>{o.label}</option>
        ))}
      </select>

      <span className="round-label">Tee time</span>
      <RangeSlider id="rp-tee" value={range} onCommit={(r) => go({ t: `${r.from}-${r.to}` })} />

      <span className="round-label">Players</span>
      <div className="round-seg">
        {[1, 2, 3, 4].map((n) => (
          <button key={n} type="button" aria-pressed={players === n} onClick={() => go({ p: String(n) })}>{n}</button>
        ))}
      </div>

      <span className="round-label">Holes</span>
      <div className="round-seg">
        {[null, 9, 18].map((n) => (
          <button key={String(n)} type="button" aria-pressed={holes === n} onClick={() => go({ h: n ? String(n) : null })}>{n ?? "Any"}</button>
        ))}
      </div>

      <label htmlFor="rp-max">Max price</label>
      <select id="rp-max" value={maxPrice ?? ""} onChange={(e) => go({ max: e.target.value || null })}>
        <option value="">Any</option>
        {PRICES.map((n) => <option key={n} value={n}>Under ${n}</option>)}
      </select>

      <label htmlFor="rp-drive">Max drive</label>
      <select id="rp-drive" value={maxDrive ?? ""} onChange={(e) => go({ drive: e.target.value || null })}>
        <option value="">Any</option>
        {DRIVES.map((n) => <option key={n} value={n}>Within {n} min</option>)}
      </select>
    </div>
  );
}
