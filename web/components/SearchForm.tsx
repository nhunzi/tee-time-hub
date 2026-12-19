"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addDays, dayLabel, monthsOf, rangeLabel, ANY_TIME, type Range } from "@/lib/dates";
import RangeSlider from "./RangeSlider";
import { RECENT_KEY } from "./RememberCourse";
import { milesBetween, nearestRegion, REGIONS } from "@/lib/regions";
import { saveStart } from "./startCookie";
import type { Parsed } from "@/lib/parse";

export type FormState = {
  region: string;
  origin: string; // town key, "here" (lat/lng), or "" when no start is chosen yet
  lat: number | null;
  lng: number | null;
  date: string;
  range: Range;
  players: number;
  maxPrice: number | null;
  holes: 9 | 18 | null;
  maxDrive: number | null;
  level: "easy" | "hard" | null;
  sort: string;
};


export type CourseItem = { id: string; name: string; city: string; lat: number; lng: number };

// Lowercase, no punctuation, so "van patten" finds "Van Patten Golf Club".
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

export default function SearchForm({ initial, todays, courses = [] }: { initial: FormState; todays: Record<string, string>; courses?: CourseItem[] }) {
  const router = useRouter();
  // Load the results page's loading screen ahead of time, so it shows the moment
  // "Show courses" is tapped instead of after the results are ready.
  useEffect(() => { router.prefetch("/results"); }, [router]);
  const [f, setF] = useState<FormState>(initial);
  const [text, setText] = useState("");
  const [understood, setUnderstood] = useState<{ key: keyof Parsed; label: string }[]>([]);
  const [note, setNote] = useState("");
  const [focused, setFocused] = useState(false);
  const [going, setGoing] = useState(false); // "Show courses" was tapped; the results are loading
  const [recent, setRecent] = useState<string[]>([]);
  const set = (change: Partial<FormState>) => setF((s) => ({ ...s, ...change }));

  // Remember town and group size on this phone only (nothing is sent anywhere),
  // unless the page was opened with a search already in the address.
  useEffect(() => {
    if (window.location.search) return;
    try {
      const saved = JSON.parse(localStorage.getItem("518-search") ?? "null");
      if (!saved) return;
      const region = REGIONS.find((r) => r.key === saved.region);
      const change: Partial<FormState> = {};
      if (region?.origins.some((o) => o.key === saved.origin)) change.origin = saved.origin;
      if ([1, 2, 3, 4].includes(saved.players)) change.players = saved.players;
      if (Object.keys(change).length) setF((s) => ({ ...s, ...change }));
    } catch {}
  }, []);

  // Course pages this phone opened recently (saved by RememberCourse).
  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"));
    } catch {}
  }, []);

  const region = REGIONS.find((r) => r.key === f.region)!;
  const today = todays[f.region];
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  async function read(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setNote("Reading…");
    const res = await fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, region: f.region }),
    });
    const p: Parsed = await res.json();
    const change: Partial<FormState> = {};
    const chips: typeof understood = [];
    if (p.origin) {
      change.origin = p.origin;
      chips.push({ key: "origin", label: "From " + region.origins.find((o) => o.key === p.origin)?.label });
    }
    if (p.date) {
      change.date = p.date;
      chips.push({ key: "date", label: dayLabel(p.date, today) });
    }
    if (p.range) {
      change.range = p.range;
      chips.push({ key: "range", label: rangeLabel(p.range).label });
    }
    if (p.players) {
      change.players = p.players;
      chips.push({ key: "players", label: `${p.players} player${p.players > 1 ? "s" : ""}` });
    }
    if (p.maxPrice) {
      change.maxPrice = p.maxPrice;
      chips.push({ key: "maxPrice", label: `Under $${p.maxPrice}` });
    }
    if (p.holes) {
      change.holes = p.holes;
      chips.push({ key: "holes", label: `${p.holes} holes` });
    }
    if (p.maxDrive) {
      change.maxDrive = p.maxDrive;
      chips.push({ key: "maxDrive", label: `Within ${p.maxDrive} min` });
    }
    if (p.sort) {
      change.sort = p.sort;
      const names = { recommended: "Recommended first", price: "Cheapest first", distance: "Closest first" };
      chips.push({ key: "sort", label: names[p.sort] });
    }
    if (chips.length) {
      setNote("Searching…");
      router.push("/results?" + query({ ...f, ...change }));
      return;
    }
    if (matches.length === 1) {
      router.push(`/course/${matches[0].id}?${query()}`);
      return;
    }
    set(change);
    setUnderstood(chips);
    setNote("Couldn't read a day, time or group size. Pick them below.");
  }

  function undo(key: keyof Parsed) {
    const defaults: Partial<FormState> = {
      origin: initial.origin,
      date: today,
      range: ANY_TIME,
      players: 2,
      maxPrice: null,
      holes: null,
      maxDrive: null,
      sort: "recommended",
    };
    const field = (key === "window" ? "range" : key) as keyof FormState;
    set({ [field]: defaults[field] } as Partial<FormState>);
    setUnderstood((u) => u.filter((c) => c.key !== key));
  }

  // Drive times start from here. `then` runs the search once the location is known.
  function useMyLocation(then?: (s: FormState) => void) {
    if (!navigator.geolocation) return setNote("This browser can't share your location. Pick a town instead.");
    setNote("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        const r = nearestRegion(lat, lng);
        const next = { ...f, origin: "here", lat, lng, region: r.key, date: r.key === f.region ? f.date : todays[r.key] };
        setF(next);
        setNote("");
        then?.(next);
      },
      () => setNote("No location shared. Pick a town to see drive times from there.")
    );
  }

  // One box does both: course names match as you type; anything else is read as a sentence.
  const words = norm(text).split(" ").filter((w) => w.length > 1);
  const matches = words.length
    ? courses.filter((c) => words.every((w) => norm(`${c.name} ${c.city}`).includes(w))).slice(0, 5)
    : [];

  // Empty box, tapped: suggest recently viewed courses, then the nearest ones to the start
  // (ordered by distance; the town is shown, not a drive time, which needs the road table).
  const town = region.origins.find((o) => o.key === f.origin);
  const start =
    f.origin === "here" && f.lat != null && f.lng != null ? { lat: f.lat, lng: f.lng, label: "you" } : town ? { lat: town.lat, lng: town.lng, label: town.label } : null;
  const recentCourses = recent.map((id) => courses.find((c) => c.id === id)).filter((c): c is CourseItem => !!c).slice(0, 3);
  const closest = start
    ? [...courses]
        .filter((c) => !recentCourses.includes(c))
        .sort((a, b) => milesBetween(start.lat, start.lng, a.lat, a.lng) - milesBetween(start.lat, start.lng, b.lat, b.lng))
        .slice(0, 5 - recentCourses.length)
    : [];
  const groups = [
    { title: "Recently viewed", list: recentCourses },
    { title: `Near ${start?.label ?? ""}`, list: closest },
  ].filter((g) => g.list.length);
  const showSuggestions = focused && !words.length && groups.length > 0;

  function query(s: FormState = f): string {
    const f = s;
    const q = new URLSearchParams({ r: f.region, d: f.date, t: `${f.range.from}-${f.range.to}`, p: String(f.players) });
    if (f.origin === "here" && f.lat != null && f.lng != null) {
      q.set("lat", f.lat.toFixed(3));
      q.set("lng", f.lng.toFixed(3));
    } else if (f.origin) q.set("o", f.origin);
    if (f.maxPrice) q.set("max", String(f.maxPrice));
    if (f.holes) q.set("h", String(f.holes));
    if (f.maxDrive) q.set("drive", String(f.maxDrive));
    if (f.level) q.set("lv", f.level);
    if (f.sort && f.sort !== "recommended") q.set("sort", f.sort);
    return q.toString();
  }

  function go(s: FormState) {
    try {
      localStorage.setItem("518-search", JSON.stringify({ region: s.region, origin: s.origin === "here" ? null : s.origin, players: s.players }));
    } catch {}
    saveStart(s.origin === "here" && s.lat != null && s.lng != null ? { lat: s.lat, lng: s.lng } : s.origin || null);
    setGoing(true);
    router.push("/results?" + query(s));
  }

  // No start chosen yet: ask for the phone's location first, then search. If they say no,
  // the note asks them to pick a town. Drive times never start from a guessed town.
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.origin) return useMyLocation(go);
    go(f);
  }

  return (
    <>
      {/* Find a course by name. A whole sentence ("4 of us Sat 2pm") also works on Enter. */}
      <form onSubmit={read} className="finder" role="search">
        <div className="finder-box">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M13 13l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
          <input
            id="ask"
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            // Short delay so a tap on a suggestion lands before the list closes.
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            onKeyDown={(e) => e.key === "Escape" && (e.target as HTMLInputElement).blur()}
            placeholder="Find a course"
            aria-label="Find a course by name"
            enterKeyHint="search"
            autoComplete="off"
          />
        </div>
        {showSuggestions && (
          <ul className="finder-hits" aria-label="Suggested courses">
            {groups.map((g) => [
              <li className="finder-title" key={g.title}>{g.title}</li>,
              ...g.list.map((c) => (
                <li key={c.id}>
                  <Link href={`/course/${c.id}?${query()}`}>
                    <b>{c.name}</b> <span>{c.city}</span>
                  </Link>
                </li>
              )),
            ])}
          </ul>
        )}
        {matches.length > 0 && (
          <ul className="finder-hits">
            {matches.map((c) => (
              <li key={c.id}>
                <Link href={`/course/${c.id}?${query()}`}>
                  <b>{c.name}</b> <span>{c.city}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {understood.length > 0 && (
          <div className="chips">
            {understood.map((c) => (
              <button type="button" className="chip" key={c.key} onClick={() => undo(c.key)} aria-label={`Undo ${c.label}`}>
                {c.label} <span aria-hidden>×</span>
              </button>
            ))}
          </div>
        )}
      </form>

      <form onSubmit={submit} className="home-form">
        <div className="field">
          <div className="label-row">
            <label htmlFor="from">From</label>
            {f.origin !== "" && f.origin !== "here" && (
              <button type="button" className="label-link" onClick={() => useMyLocation()}>Use my location</button>
            )}
          </div>
          <div className="loc">
            <select
              id="from"
              value={f.origin === "here" ? "here" : f.origin ? `${f.region}|${f.origin}` : ""}
              onChange={(e) => {
                if (e.target.value === "here" || !e.target.value) return;
                if (e.target.value === "locate") return useMyLocation();
                const [r, o] = e.target.value.split("|");
                set({ region: r, origin: o, lat: null, lng: null, date: r === f.region ? f.date : todays[r] });
              }}
            >
              {!f.origin && <option value="">Your location</option>}
              {f.origin === "here" && <option value="here">My location</option>}
              {f.origin !== "here" && <option value="locate">Use my location</option>}
              {REGIONS.map((r) => (
                <optgroup key={r.key} label={r.label}>
                  {r.origins.map((o) => (
                    <option key={o.key} value={`${r.key}|${o.key}`}>{o.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <span className="label">
            Day <span className="label-month">· {monthsOf(days)}</span>
          </span>
          <div className="tiles">
            {days.map((d) => (
              <button type="button" key={d} aria-pressed={f.date === d} onClick={() => set({ date: d })}>
                <small>{d === today ? "Today" : new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</small>
                <b>{Number(d.slice(8))}</b>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="label">Tee time</span>
          <RangeSlider value={f.range} onCommit={(r) => set({ range: r })} />
        </div>

        {/* Players, then holes, each on its own row. */}
        <div className="field-pair">
          <div className="field">
            <span className="label">Players</span>
            <div className="seg">
            {[1, 2, 3, 4].map((n) => (
                <button type="button" key={n} aria-pressed={f.players === n} onClick={() => set({ players: n })}>{n}</button>
            ))}
            </div>
          </div>
          <div className="field">
            <span className="label">Holes</span>
            <div className="seg">
            {([null, 9, 18] as const).map((h) => (
                <button type="button" key={String(h)} aria-pressed={f.holes === h} onClick={() => set({ holes: h })}>{h ?? "Any"}</button>
            ))}
            </div>
          </div>
        </div>

        <details className="more-filters" open={f.maxPrice != null || f.maxDrive != null || f.level != null}>
          <summary>
            More filters <span>{[f.maxPrice ? `Under $${f.maxPrice}` : "Any price", f.maxDrive ? `within ${f.maxDrive} min` : "any drive", ...(f.level ? [f.level === "easy" ? "beginner-friendly" : "challenging"] : [])].join(" · ")}</span>
          </summary>
        <div className="field">
          <span className="label">Level</span>
          <div className="seg">
            {([[null, "Any"], ["easy", "Beginner-friendly"], ["hard", "Challenging"]] as const).map(([v, label]) => (
              <button type="button" key={label} aria-pressed={f.level === v} onClick={() => set({ level: v })}>{label}</button>
            ))}
          </div>
        </div>

        <Limit
          id="max"
          label="Max price"
          value={f.maxPrice}
          min={20}
          max={150}
          step={5}
          show={(v) => `$${v} per player`}
          anyText="Any price"
          onChange={(v) => set({ maxPrice: v })}
        />

        <Limit
          id="drive"
          label="Max drive"
          value={f.maxDrive}
          min={5}
          max={60}
          step={5}
          show={(v) => `${v} min`}
          anyText="Any distance"
          onChange={(v) => set({ maxDrive: v })}
        />

        </details>

        <div className="go-bar">
          <button className="go" type="submit" disabled={going} aria-busy={going}>
            {going ? "Finding courses…" : "Show courses"}
          </button>
        </div>
      </form>
      <p className="ask-note" aria-live="polite">{note}</p>
    </>
  );
}

// A slider for a limit (price, drive). All the way right means no limit.
function Limit({ id, label, value, min, max, step, show, anyText, onChange }: {
  id: string; label: string; value: number | null; min: number; max: number; step: number;
  show: (v: number) => string; anyText: string; onChange: (v: number | null) => void;
}) {
  const top = max + step; // one notch past the max = "Any"
  const pos = value == null ? top : Math.min(Math.max(value, min), max);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="limit">
        <output htmlFor={id}>{value == null ? anyText : show(pos)}</output>
        <input
          id={id}
          type="range"
          min={min}
          max={top}
          step={step}
          value={pos}
          onChange={(e) => {
            const v = Number(e.target.value);
            onChange(v >= top ? null : v);
          }}
        />
        <div className="limit-ends"><span>{show(min).replace(" per player", "")}</span><span>Any</span></div>
      </div>
    </div>
  );
}
