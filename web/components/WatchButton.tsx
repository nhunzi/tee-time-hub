"use client";
// "Watch for openings" on a course page: pick courses, days, a time window and
// players, and we text the moment a matching tee time opens.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import PhoneSignIn from "./PhoneSignIn";
import { useSignedIn } from "./useSignedIn";

const DAY_LETTERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TIMES = [
  { label: "Morning", from: 6, to: 10 },
  { label: "Midday", from: 10, to: 13 },
  { label: "Afternoon", from: 13, to: 16 },
  { label: "Twilight", from: 16, to: 20 },
];

type Option = { id: string; name: string };

export default function WatchButton(props: Props) {
  // Links elsewhere ("Text me if one opens") point at #watch: open the panel and bring it into view.
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const check = () => {
      if (window.location.hash === "#watch") {
        setOpen(true);
        requestAnimationFrame(() => ref.current?.scrollIntoView({ block: "start" }));
      }
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
  return (
    <div id="watch" ref={ref} className="watch-wrap">
      <Watch {...props} open={open} setOpen={setOpen} />
    </div>
  );
}

type Props = { course: Option; nearby: Option[]; day: number; from: number; to: number; players: number };

function Watch({ course, nearby, day, from, to, players: startPlayers, open, setOpen }: Props & { open: boolean; setOpen: (v: boolean) => void }) {
  const signedIn = useSignedIn();
  const [courses, setCourses] = useState<string[]>([course.id]);
  const [days, setDays] = useState<number[]>([day]);
  const [times, setTimes] = useState<number[]>(TIMES.map((t, i) => (t.from < to && t.to > from ? i : -1)).filter((i) => i >= 0));
  const [players, setPlayers] = useState(startPlayers);
  const [step, setStep] = useState<"pick" | "phone" | "done">("pick");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const hours = times.length ? { from: Math.min(...times.map((i) => TIMES[i].from)), to: Math.max(...times.map((i) => TIMES[i].to)) } : null;

  async function save() {
    if (!hours) return setError("Pick a time of day.");
    setBusy(true);
    setError("");
    const res = await fetch("/api/watches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseIds: courses, days, from: hours.from, to: hours.to, players }),
    }).catch(() => null);
    const b = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.status === 401) return setStep("phone");
    if (!res?.ok || !b?.ok) return setError(b?.error ?? "Couldn't save that. Try again in a minute.");
    setStep("done");
  }

  if (!open) {
    return (
      <div className="watch-bar">
        <span>Time you want isn&apos;t here? We&apos;ll text you the moment one opens.</span>
        <button type="button" className="btn alt watch-open" onClick={() => setOpen(true)}>
          Watch for openings
        </button>
      </div>
    );
  }

  if (step === "done") {
    return (
      <div className="alert-box done watch" role="status">
        <b>Watching</b>
        <p>
          We&apos;ll text you when a time opens for {players} at {courses.length === 1 ? course.name : `${courses.length} courses`}. Manage it in <Link href="/alerts">Alerts</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="alert-box watch">
      <b>Text me when a time opens</b>
      {step === "phone" ? (
        <>
          <p>Enter your mobile number. We&apos;ll text a code to confirm it.</p>
          <PhoneSignIn button="Text me" onDone={save} />
        </>
      ) : (
        <>
          <div className="w-group">
            <span className="w-label">Courses</span>
            <div className="w-chips">
              {[course, ...nearby].map((c) => (
                <button key={c.id} type="button" aria-pressed={courses.includes(c.id)} onClick={() => setCourses(courses.includes(c.id) && courses.length === 1 ? courses : toggle(courses, c.id))}>
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          <div className="w-group">
            <span className="w-label">Days</span>
            <div className="w-chips days">
              {DAY_LETTERS.map((d, i) => (
                <button key={d} type="button" aria-pressed={days.includes(i)} onClick={() => setDays(days.includes(i) && days.length === 1 ? days : toggle(days, i))}>
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="w-group">
            <span className="w-label">Time</span>
            <div className="w-chips">
              {TIMES.map((t, i) => (
                <button key={t.label} type="button" aria-pressed={times.includes(i)} onClick={() => setTimes(toggle(times, i))}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="w-group">
            <span className="w-label">Players</span>
            <div className="w-chips days">
              {[1, 2, 3, 4].map((n) => (
                <button key={n} type="button" aria-pressed={players === n} onClick={() => setPlayers(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="alert-row">
            <button className="btn" type="button" disabled={busy} onClick={() => (signedIn ? save() : setStep("phone"))}>
              {busy ? "Saving…" : "Watch"}
            </button>
            <button className="btn alt" type="button" onClick={() => setOpen(false)}>Cancel</button>
          </div>
          <p className="small muted">Everyone watching gets the text at the same moment. First to book gets the time.</p>
        </>
      )}
      {error && <p className="alert-err">{error}</p>}
    </div>
  );
}
