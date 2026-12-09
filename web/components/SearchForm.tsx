"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addDays, dayLabel, WINDOWS, type TimeWindow } from "@/lib/dates";
import { nearestRegion, REGIONS } from "@/lib/regions";
import type { Parsed } from "@/lib/parse";

export type FormState = {
  region: string;
  origin: string; // origin key, or "here"
  lat: number | null;
  lng: number | null;
  date: string;
  windows: TimeWindow[];
  players: number;
  maxPrice: number | null;
  holes: 9 | 18 | null;
  maxDrive: number | null;
  level: "easy" | "hard" | null;
  sort: string;
};

const EXAMPLES = ["Van Patten", "cheap 9 holes Sunday morning", "2 of us after 4, within 20 min"];

export type CourseItem = { id: string; name: string; city: string };

// Lowercase, no punctuation, so "van patten" finds "Van Patten Golf Club".
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

export default function SearchForm({ initial, todays, courses = [] }: { initial: FormState; todays: Record<string, string>; courses?: CourseItem[] }) {
  const router = useRouter();
  const [f, setF] = useState<FormState>(initial);
  const [text, setText] = useState("");
  const [understood, setUnderstood] = useState<{ key: keyof Parsed; label: string }[]>([]);
  const [note, setNote] = useState("");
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
    if (p.window) {
      change.windows = [p.window];
      chips.push({ key: "window", label: WINDOWS.find((w) => w.key === p.window)!.label });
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
    set(change);
    setUnderstood(chips);
    setNote(chips.length ? "Here's what I understood. Tap one to undo it." : "Couldn't pick out a day, time or group size. Use the fields below.");
  }

  // Time is multi-select: tap to add or remove a window, but always keep one.
  function toggleWindow(k: TimeWindow) {
    const has = f.windows.includes(k);
    if (has && f.windows.length === 1) return;
    const next = has ? f.windows.filter((x) => x !== k) : [...f.windows, k];
    set({ windows: WINDOWS.map((w) => w.key).filter((x) => next.includes(x)) });
  }

  function undo(key: keyof Parsed) {
    const defaults: Partial<FormState> = {
      origin: initial.origin,
      date: today,
      windows: ["morning"],
      players: 2,
      maxPrice: null,
      holes: null,
      maxDrive: null,
      sort: "recommended",
    };
    const field = (key === "window" ? "windows" : key) as keyof FormState;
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

  function query(): string {
    const q = new URLSearchParams({ r: f.region, d: f.date, t: f.windows.join(","), p: String(f.players) });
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

  return (
    <>
      <form onSubmit={read}>
        <label className="ask-label" htmlFor="ask">Search a course, or say what you want</label>
        <div className="ask">
          <input
            id="ask"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="“4 of us Sat after 2, under $50”"
            enterKeyHint="go"
          />
          <button type="submit">Fill in</button>
        </div>
        {!text && (
          <p className="ask-try">
            Try{" "}
            {EXAMPLES.map((x, i) => (
              <span key={x}>
                {i > 0 && " · "}
                <button type="button" className="linkish" onClick={() => setText(x)}>{x}</button>
              </span>
            ))}
          </p>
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
        <p className="ask-note" aria-live="polite">{note}</p>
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

      <form onSubmit={submit} style={{ marginTop: 14 }}>
        <div className="field">
          <label htmlFor="from">From</label>
          <div className="loc">
            <select
              id="from"
              value={f.origin === "here" ? "here" : `${f.region}|${f.origin}`}
              onChange={(e) => {
                if (e.target.value === "here") return;
                const [r, o] = e.target.value.split("|");
                set({ region: r, origin: o, lat: null, lng: null, date: r === f.region ? f.date : todays[r] });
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
            <button type="button" className="linkish" onClick={useMyLocation}>Use my location</button>
          </div>
        </div>

        <div className="field">
          <span className="label">Day</span>
          <div className="seg">
            {days.map((d) => (
              <button type="button" key={d} aria-pressed={f.date === d} onClick={() => set({ date: d })}>
                {d === today ? "Today" : new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
                <small>{new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="label">Time <small>pick any</small></span>
          <div className="seg">
            {WINDOWS.map((w) => (
              <button type="button" key={w.key} aria-pressed={f.windows.includes(w.key)} onClick={() => toggleWindow(w.key)}>
                {w.label}
                <small>{w.text}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="label">Players</span>
          <div className="seg">
            {[1, 2, 3, 4].map((n) => (
              <button type="button" key={n} aria-pressed={f.players === n} onClick={() => set({ players: n })}>{n}</button>
            ))}
          </div>
        </div>

        <details className="more-filters" open={f.holes != null || f.maxPrice != null || f.maxDrive != null || f.level != null}>
          <summary>
            More filters <span>{[f.holes ? `${f.holes} holes` : "Any holes", f.maxPrice ? `under $${f.maxPrice}` : "any price", f.maxDrive ? `within ${f.maxDrive} min` : "any drive", ...(f.level ? [f.level === "easy" ? "beginner-friendly" : "challenging"] : [])].join(" · ")}</span>
          </summary>
        <div className="field">
          <span className="label">Holes</span>
          <div className="seg">
            {([null, 9, 18] as const).map((h) => (
              <button type="button" key={String(h)} aria-pressed={f.holes === h} onClick={() => set({ holes: h })}>{h ?? "Any"}</button>
            ))}
          </div>
        </div>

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
