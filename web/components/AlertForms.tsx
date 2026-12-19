"use client";
// The two alert forms, used everywhere an alert is made or changed: the Alerts page,
// a course page and the results page all open these same forms, filled in from
// where the golfer was.
//   Opening alert: text me the moment a time opens at these courses.
//   Weekly picks:  text me the best places to play on my day, every week.
import { useEffect, useRef, useState } from "react";
import PhoneSignIn from "./PhoneSignIn";
import { useSignedIn } from "./useSignedIn";

export type Option = { id: string; name: string };
export type OpeningInput = { courseIds: string[]; days: number[]; from: number; to: number; players: number };

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

// Posts to the API. A 401 means "sign in first": the form then asks for the phone
// and saves again once the code is confirmed.
function useSave(url: string, onSaved: () => void) {
  const signedIn = useSignedIn();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needPhone, setNeedPhone] = useState(false);
  async function send(body: object) {
    setBusy(true);
    setError("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const b = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.status === 401) return setNeedPhone(true);
    if (!res?.ok || !b?.ok) return setError(b?.error ?? "Couldn't save that. Try again in a minute.");
    onSaved();
  }
  return { signedIn, busy, error, setError, needPhone, setNeedPhone, send };
}

function Chips<T extends string | number>({ items, on, onTap, wide }: { items: { key: T; label: string }[]; on: (k: T) => boolean; onTap: (k: T) => void; wide?: boolean }) {
  return (
    <div className={`w-chips${wide ? "" : " days"}`}>
      {items.map((it) => (
        <button key={String(it.key)} type="button" aria-pressed={on(it.key)} onClick={() => onTap(it.key)}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

function Phone({ save }: { save: () => void }) {
  return (
    <>
      <p>Enter your mobile number. We&apos;ll text a code to confirm it.</p>
      <PhoneSignIn button="Text me" onDone={save} />
    </>
  );
}


// A dropdown of every course to tick, several at once. Closed, it shows what's
// picked; tap it to open the list; tap outside (or Done) to close. The search box
// narrows the list. Suggested courses (the one you were on, its neighbours) come first.
function CoursePicker({ courses, picked, setPicked, suggested }: { courses: Option[]; picked: string[]; setPicked: (v: string[]) => void; suggested: string[] }) {
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const name = (cid: string) => courses.find((c) => c.id === cid)?.name ?? cid;
  const q = find.trim().toLowerCase();
  const rank = (id: string) => (suggested.includes(id) ? suggested.indexOf(id) : suggested.length);
  const list = courses
    .filter((c) => !q || c.name.toLowerCase().includes(q))
    .sort((x, y) => rank(x.id) - rank(y.id) || x.name.localeCompare(y.name));
  const summary = !picked.length ? "Pick courses" : picked.length <= 2 ? picked.map(name).join(", ") : `${name(picked[0])}, ${name(picked[1])} +${picked.length - 2} more`;
  return (
    <div className="cpick" ref={box}>
      <button type="button" className={`cpick-field${picked.length ? "" : " empty"}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{summary}</span>
        <i className="cpick-chev" aria-hidden />
      </button>
      {open && (
        <div className="cpick-pop">
          <div className="cpick-top">
            <input className="w-find" type="search" placeholder="Search courses" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Search courses" />
          </div>
          <ul className="cpick-list">
            {list.map((c) => (
              <li key={c.id}>
                <label>
                  <input type="checkbox" checked={picked.includes(c.id)} onChange={() => setPicked(toggle(picked, c.id))} />
                  <span>{c.name}</span>
                </label>
              </li>
            ))}
            {!list.length && <li className="cpick-none">No course matches “{find}”.</li>}
          </ul>
          <div className="cpick-foot">
            <span>{picked.length} picked{picked.length > 0 && <> · <button type="button" className="linkish" onClick={() => setPicked([])}>Clear</button></>}</span>
            <button type="button" className="btn" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

const clockText = (m: number) => {
  const h = Math.floor(m / 60), mm = m % 60;
  return `${h % 12 || 12}:${String(mm).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
};

// From and To, as two plain selects (the phone's own wheel on iPhone). Narrow, like
// 8:00 to 8:30am for one tee time, or wide, like 6am to 1pm. Minutes after midnight.
function TimePicker({ from, to, set, step, min = 5 * 60, max = 21 * 60 }: { from: number; to: number; set: (from: number, to: number) => void; step: number; min?: number; max?: number }) {
  const opts = Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => min + i * step);
  return (
    <div className="tpick">
      <label>
        <span>From</span>
        <select className="w-select" value={from} onChange={(e) => { const f = Number(e.target.value); set(f, Math.max(to, f + step)); }}>
          {opts.slice(0, -1).map((m) => <option key={m} value={m}>{clockText(m)}</option>)}
        </select>
      </label>
      <label>
        <span>To</span>
        <select className="w-select" value={to} onChange={(e) => { const t = Number(e.target.value); set(Math.min(from, t - step), t); }}>
          {opts.slice(1).map((m) => <option key={m} value={m}>{clockText(m)}</option>)}
        </select>
      </label>
      <button type="button" className="linkish" onClick={() => set(min === 5 * 60 ? 6 * 60 : min, max === 21 * 60 ? 20 * 60 : max)}>Any time</button>
    </div>
  );
}

// ---------- Opening alert ----------

export function OpeningAlertForm({
  courses,
  suggested,
  initial,
  id,
  onSaved,
  onCancel,
}: {
  courses: Option[]; // every course that can be watched (for the search box)
  suggested: string[]; // shown as quick picks: the course you were on and its neighbours
  initial: OpeningInput;
  id?: string; // editing this alert
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [picked, setPicked] = useState<string[]>(initial.courseIds);
  const [days, setDays] = useState<number[]>(initial.days);
  const snap = (m: number) => Math.round(m / 15) * 15;
  const [win, setWin] = useState({ from: snap(initial.from), to: snap(initial.to) });
  const [players, setPlayers] = useState(initial.players);
  const s = useSave("/api/watches", onSaved);

  function save() {
    if (!picked.length) return s.setError("Pick at least one course.");
    if (!days.length) return s.setError("Pick at least one day.");
    s.send({ id, courseIds: picked, days, from: win.from, to: win.to, players });
  }

  return (
    <div className="alert-box watch">
      <b>{id ? "Edit opening alert" : "Text me when a time opens"}</b>
      {s.needPhone ? (
        <Phone save={save} />
      ) : (
        <>
          <div className="w-group">
            <span className="w-label">Courses</span>
            <CoursePicker courses={courses} picked={picked} setPicked={setPicked} suggested={suggested} />
          </div>
          <div className="w-group">
            <span className="w-label">Days</span>
            <Chips items={DAY_SHORT.map((d, i) => ({ key: i, label: d }))} on={(k) => days.includes(k)} onTap={(k) => setDays(toggle(days, k))} />
          </div>
          <div className="w-group">
            <span className="w-label">Tee time</span>
            <TimePicker from={win.from} to={win.to} step={15} set={(from, to) => setWin({ from, to })} />
          </div>
          <div className="w-group">
            <span className="w-label">Players</span>
            <Chips items={[1, 2, 3, 4].map((n) => ({ key: n, label: String(n) }))} on={(k) => players === k} onTap={setPlayers} />
          </div>
          <div className="alert-row">
            <button className="btn" type="button" disabled={s.busy} onClick={() => (s.signedIn ? save() : s.setNeedPhone(true))}>
              {s.busy ? "Saving…" : id ? "Save changes" : "Turn on alert"}
            </button>
            {onCancel && <button className="btn alt" type="button" onClick={onCancel}>Cancel</button>}
          </div>
          <p className="small muted">Everyone watching gets the text at the same moment. First to book gets the time.</p>
        </>
      )}
      {s.error && <p className="alert-err">{s.error}</p>}
    </div>
  );
}

// ---------- Weekly picks ----------

export type Town = { key: string; label: string };

export function WeeklyPicksForm({
  region,
  towns,
  courses,
  initialDay,
  initialQuery,
  id,
  onSaved,
  onCancel,
}: {
  region: string;
  towns: Town[];
  courses: Option[]; // for "only these courses"
  initialDay: number;
  initialQuery: string; // a saved search, e.g. "o=albany&t=13-20&p=2"
  id?: string;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const q0 = new URLSearchParams(initialQuery);
  const [t0, t1] = (q0.get("t") ?? "6-20").split("-").map(Number);
  const [day, setDay] = useState(initialDay);
  const [town, setTown] = useState(q0.get("o") ?? towns[0]?.key ?? "");
  const [win, setWin] = useState({ from: (t0 || 6) * 60, to: (t1 || 20) * 60 });
  const [players, setPlayers] = useState(Number(q0.get("p")) || 2);
  const [holes, setHoles] = useState(Number(q0.get("h")) || 0);
  const [mine, setMine] = useState<string[]>((q0.get("c") ?? "").split(",").filter(Boolean));
  const [only, setOnly] = useState(mine.length > 0);
  const s = useSave("/api/saturday", onSaved);
  const sendName = DAY_LONG[(day + 5) % 7]; // the text goes out two days before

  function save() {
    if (only && !mine.length) return s.setError("Pick at least one course, or choose Any course.");
    // Keep the rest of a search made on the results page (max price, drive...), change what the form shows.
    const q = new URLSearchParams(initialQuery);
    q.set("r", region);
    q.delete("lat");
    q.delete("lng");
    q.set("o", town);
    q.set("t", `${win.from / 60}-${win.to / 60}`);
    q.set("p", String(players));
    if (holes) q.set("h", String(holes));
    else q.delete("h");
    if (only) q.set("c", mine.join(","));
    else q.delete("c");
    s.send({ id, day, q: q.toString() });
  }

  return (
    <div className="alert-box watch">
      <b>{id ? "Edit weekly picks" : "Weekly picks"}</b>
      {s.needPhone ? (
        <Phone save={save} />
      ) : (
        <>
          <p>Every {sendName} evening, a text with who has open tee times {DAY_LONG[day]}{only ? " at your courses" : ""}, and the price.</p>
          <div className="w-group">
            <span className="w-label">Day you play</span>
            <Chips items={DAY_SHORT.map((d, i) => ({ key: i, label: d }))} on={(k) => day === k} onTap={setDay} />
          </div>
          <div className="w-group">
            <span className="w-label">Courses</span>
            <Chips wide items={[{ key: "any", label: "Any course" }, { key: "only", label: "Only courses I pick" }]} on={(k) => (k === "only") === only} onTap={(k) => setOnly(k === "only")} />
            {only && <CoursePicker courses={courses} picked={mine} setPicked={setMine} suggested={[]} />}
          </div>
          {!only && (
          <div className="w-group">
            <span className="w-label">Near</span>
            <select className="w-select" value={town} onChange={(e) => setTown(e.target.value)}>
              {towns.map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </select>
          </div>
          )}
          <div className="w-group">
            <span className="w-label">Tee time</span>
            <TimePicker from={win.from} to={win.to} step={60} min={6 * 60} max={20 * 60} set={(from, to) => setWin({ from, to })} />
          </div>
          <div className="w-group">
            <span className="w-label">Players</span>
            <Chips items={[1, 2, 3, 4].map((n) => ({ key: n, label: String(n) }))} on={(k) => players === k} onTap={setPlayers} />
          </div>
          <div className="w-group">
            <span className="w-label">Holes</span>
            <Chips items={[{ key: 0, label: "Any" }, { key: 9, label: "9" }, { key: 18, label: "18" }]} on={(k) => holes === k} onTap={setHoles} />
          </div>
          <div className="alert-row">
            <button className="btn" type="button" disabled={s.busy} onClick={() => (s.signedIn ? save() : s.setNeedPhone(true))}>
              {s.busy ? "Saving…" : id ? "Save changes" : `Text me ${DAY_LONG[day]} picks`}
            </button>
            {onCancel && <button className="btn alt" type="button" onClick={onCancel}>Cancel</button>}
          </div>
        </>
      )}
      {s.error && <p className="alert-err">{s.error}</p>}
    </div>
  );
}
