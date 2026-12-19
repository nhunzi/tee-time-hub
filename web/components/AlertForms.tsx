"use client";
// The two alert forms, used everywhere an alert is made or changed: the Alerts page,
// a course page and the results page all open these same forms, filled in from
// where the golfer was.
//   Opening alert: text me the moment a time opens at these courses.
//   Weekly picks:  text me the best places to play on my day, every week.
import { useState } from "react";
import PhoneSignIn from "./PhoneSignIn";
import { useSignedIn } from "./useSignedIn";

export type Option = { id: string; name: string };
export type OpeningInput = { courseIds: string[]; days: number[]; from: number; to: number; players: number };

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const TIMES = [
  { label: "Morning", from: 6, to: 10 },
  { label: "Midday", from: 10, to: 13 },
  { label: "Afternoon", from: 13, to: 16 },
  { label: "Twilight", from: 16, to: 20 },
];
const timesFor = (from: number, to: number) => TIMES.map((t, i) => (t.from < to && t.to > from ? i : -1)).filter((i) => i >= 0);
const hoursFor = (times: number[]) => (times.length ? { from: Math.min(...times.map((i) => TIMES[i].from)), to: Math.max(...times.map((i) => TIMES[i].to)) } : null);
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


// Every course in a list to tick, several at once. The search box only narrows the
// list. Suggested courses (the one you were on, its neighbours) come first.
function CoursePicker({ courses, picked, setPicked, suggested }: { courses: Option[]; picked: string[]; setPicked: (v: string[]) => void; suggested: string[] }) {
  const [find, setFind] = useState("");
  const q = find.trim().toLowerCase();
  const rank = (id: string) => (suggested.includes(id) ? suggested.indexOf(id) : suggested.length);
  const list = courses
    .filter((c) => !q || c.name.toLowerCase().includes(q))
    .sort((x, y) => rank(x.id) - rank(y.id) || x.name.localeCompare(y.name));
  return (
    <div className="cpick">
      <div className="cpick-top">
        <input className="w-find" type="search" placeholder="Search courses" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Search courses" />
        <span className="cpick-count">
          {picked.length} picked{picked.length > 0 && <> · <button type="button" className="linkish" onClick={() => setPicked([])}>Clear</button></>}
        </span>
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
  const [times, setTimes] = useState<number[]>(timesFor(initial.from, initial.to));
  const [players, setPlayers] = useState(initial.players);
  const s = useSave("/api/watches", onSaved);

  function save() {
    const hours = hoursFor(times);
    if (!picked.length) return s.setError("Pick at least one course.");
    if (!days.length) return s.setError("Pick at least one day.");
    if (!hours) return s.setError("Pick a time of day.");
    s.send({ id, courseIds: picked, days, from: hours.from, to: hours.to, players });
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
            <span className="w-label">Time</span>
            <Chips wide items={TIMES.map((t, i) => ({ key: i, label: t.label }))} on={(k) => times.includes(k)} onTap={(k) => setTimes(toggle(times, k))} />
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
  const [times, setTimes] = useState<number[]>(timesFor(t0 || 6, t1 || 20));
  const [players, setPlayers] = useState(Number(q0.get("p")) || 2);
  const [holes, setHoles] = useState(Number(q0.get("h")) || 0);
  const [mine, setMine] = useState<string[]>((q0.get("c") ?? "").split(",").filter(Boolean));
  const [only, setOnly] = useState(mine.length > 0);
  const s = useSave("/api/saturday", onSaved);
  const sendName = DAY_LONG[(day + 5) % 7]; // the text goes out two days before

  function save() {
    const hours = hoursFor(times);
    if (!hours) return s.setError("Pick a time of day.");
    if (only && !mine.length) return s.setError("Pick at least one course, or choose Any course.");
    // Keep the rest of a search made on the results page (max price, drive...), change what the form shows.
    const q = new URLSearchParams(initialQuery);
    q.set("r", region);
    q.delete("lat");
    q.delete("lng");
    q.set("o", town);
    q.set("t", `${hours.from}-${hours.to}`);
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
          <p>Every {sendName} evening, a text with the 3 best {only ? "of your courses" : "places to play"} {DAY_LONG[day]}.</p>
          <div className="w-group">
            <span className="w-label">Day you play</span>
            <Chips items={DAY_SHORT.map((d, i) => ({ key: i, label: d }))} on={(k) => day === k} onTap={setDay} />
          </div>
          <div className="w-group">
            <span className="w-label">Courses</span>
            <Chips wide items={[{ key: "any", label: "Any course" }, { key: "only", label: "Only courses I pick" }]} on={(k) => (k === "only") === only} onTap={(k) => setOnly(k === "only")} />
            {only && <CoursePicker courses={courses} picked={mine} setPicked={setMine} suggested={[]} />}
          </div>
          <div className="w-group">
            <span className="w-label">{only ? "Drive times from" : "From"}</span>
            <select className="w-select" value={town} onChange={(e) => setTown(e.target.value)}>
              {towns.map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="w-group">
            <span className="w-label">Time</span>
            <Chips wide items={TIMES.map((t, i) => ({ key: i, label: t.label }))} on={(k) => times.includes(k)} onTap={(k) => setTimes(toggle(times, k))} />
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
