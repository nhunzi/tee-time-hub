"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addDays, dayLabel, rangeLabel, ANY_TIME, type Range } from "@/lib/dates";
import RangeSlider from "./RangeSlider";
import { nearestRegion, REGIONS } from "@/lib/regions";
import type { Parsed } from "@/lib/parse";

export type FormState = {
  region: string;
  origin: string; // origin key, or "here"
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


type Part = "day" | "time" | "players" | "holes" | "from";

export type CourseItem = { id: string; name: string; city: string };

// Lowercase, no punctuation, so "van patten" finds "Van Patten Golf Club".
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

export default function SearchForm({ initial, todays, courses = [] }: { initial: FormState; todays: Record<string, string>; courses?: CourseItem[] }) {
  const router = useRouter();
  const [f, setF] = useState<FormState>(initial);
  const [text, setText] = useState("");
  const [understood, setUnderstood] = useState<{ key: keyof Parsed; label: string }[]>([]);
  const [note, setNote] = useState("");
  const [open, setOpen] = useState<Part | null>(null);
  const [typeOpen, setTypeOpen] = useState(false);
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
      const names = { recommended: "Recommended first", price: "Cheapest first", distance: "Closest first", weather: "Best weather first" };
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

  function useMyLocation() {
    if (!navigator.geolocation) return setNote("This browser can't share your location.");
    setNote("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        const r = nearestRegion(lat, lng);
        set({ origin: "here", lat, lng, region: r.key, date: todays[r.key] });
        setNote(`Using your location (${r.label}).`);
      },
      () => setNote("Couldn't get your location. Pick a starting point instead.")
    );
  }

  // One box does both: course names match as you type; anything else is read as a sentence.
  const words = norm(text).split(" ").filter((w) => w.length > 1);
  const matches = words.length
    ? courses.filter((c) => words.every((w) => norm(`${c.name} ${c.city}`).includes(w))).slice(0, 5)
    : [];

  function query(s: FormState = f): string {
    const f = s;
    const q = new URLSearchParams({ r: f.region, d: f.date, t: `${f.range.from}-${f.range.to}`, p: String(f.players) });
    if (f.origin === "here" && f.lat != null && f.lng != null) {
      q.set("lat", f.lat.toFixed(3));
      q.set("lng", f.lng.toFixed(3));
    } else q.set("o", f.origin);
    if (f.maxPrice) q.set("max", String(f.maxPrice));
    if (f.holes) q.set("h", String(f.holes));
    if (f.maxDrive) q.set("drive", String(f.maxDrive));
    if (f.level) q.set("lv", f.level);
    if (f.sort && f.sort !== "recommended") q.set("sort", f.sort);
    return q.toString();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      localStorage.setItem("518-search", JSON.stringify({ region: f.region, origin: f.origin === "here" ? null : f.origin, players: f.players }));
    } catch {}
    router.push("/results?" + query());
  }

  // The search reads as one sentence; each bold part opens its own control.
  const originLabel = f.origin === "here" ? "my location" : region.origins.find((o) => o.key === f.origin)?.label ?? "";
  const parts: { key: Part; text: string; pre?: string }[] = [
    { key: "day", text: dayLabel(f.date, today) },
    { key: "time", text: rangeLabel(f.range).label.replace(/^Any time$/, "any time") },
    { key: "players", text: `${f.players} player${f.players > 1 ? "s" : ""}` },
    { key: "holes", text: f.holes ? `${f.holes} holes` : "9 or 18 holes" },
    { key: "from", text: originLabel, pre: "from " },
  ];
  const pick = (change: Partial<FormState>) => {
    set(change);
    setOpen(null);
  };

  return (
    <>
      <form onSubmit={submit} className="home-form">
        <p className="sentence">
          {parts.map((p, i) => (
            <span key={p.key}>
              {i > 0 && <span className="sep">{p.pre ? " " : " · "}</span>}
              {p.pre}
              <button
                type="button"
                className="tok"
                aria-expanded={open === p.key}
                onClick={() => setOpen(open === p.key ? null : p.key)}
              >
                {p.text}
              </button>
            </span>
          ))}
        </p>

        {open && (
          <div className="tok-panel">
            {open === "day" && (
              <div className="seg days">
                {days.map((d) => (
                  <button type="button" key={d} aria-pressed={f.date === d} onClick={() => pick({ date: d })}>
                    {d === today ? "Today" : new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
                    <small>{new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</small>
                  </button>
                ))}
              </div>
            )}
            {open === "time" && (
              <>
                <RangeSlider value={f.range} onCommit={(r) => set({ range: r })} />
                <button type="button" className="tok-done" onClick={() => setOpen(null)}>Done</button>
              </>
            )}
            {open === "players" && (
              <div className="seg">
                {[1, 2, 3, 4].map((n) => (
                  <button type="button" key={n} aria-pressed={f.players === n} onClick={() => pick({ players: n })}>{n}</button>
                ))}
              </div>
            )}
            {open === "holes" && (
              <div className="seg">
                {([null, 9, 18] as const).map((h) => (
                  <button type="button" key={String(h)} aria-pressed={f.holes === h} onClick={() => pick({ holes: h })}>{h ?? "Any"}</button>
                ))}
              </div>
            )}
            {open === "from" && (
              <div className="loc">
                <select
                  id="from"
                  aria-label="Starting from"
                  value={f.origin === "here" ? "here" : `${f.region}|${f.origin}`}
                  onChange={(e) => {
                    if (e.target.value === "here") return;
                    const [r, o] = e.target.value.split("|");
                    pick({ region: r, origin: o, lat: null, lng: null, date: r === f.region ? f.date : todays[r] });
                  }}
                >
                  {f.origin === "here" && <option value="here">My location</option>}
                  {REGIONS.map((r) => (
                    <optgroup key={r.key} label={r.label}>
                      {r.origins.map((o) => (
                        <option key={o.key} value={`${r.key}|${o.key}`}>{o.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <button type="button" className="linkish" onClick={() => { useMyLocation(); setOpen(null); }}>Use my location</button>
              </div>
            )}
          </div>
        )}
        <p className="tok-hint">Tap any part to change it.</p>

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
          <button className="go" type="submit">Show courses</button>
        </div>
      </form>

      {/* Typing is optional: a course name, or the round in plain words. */}
      <details className="type-it" open={typeOpen} onToggle={(e) => setTypeOpen((e.target as HTMLDetailsElement).open)}>
        <summary>Or find a course by name, or type it out</summary>
        <form onSubmit={read}>
          <div className="ask">
            <input
              id="ask"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Van Patten, or “4 of us Sat 2pm”"
              aria-label="Search a course, or say what you want"
              enterKeyHint="go"
              autoFocus={typeOpen}
            />
            <button type="submit">Go</button>
          </div>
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
      </details>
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
