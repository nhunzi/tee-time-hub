"use client";
// "Play most Saturdays?" box under the results: turns on the weekly text for this
// search. Signed in already: one tap. Not yet: phone and code first.
import Link from "next/link";
import { useState } from "react";
import PhoneSignIn from "./PhoneSignIn";
import { SampleText } from "./AlertExplain";
import { useSignedIn } from "./useSignedIn";

export default function AlertSignup({ day, dayName, sendName, query, offSeason }: { day: number; dayName: string; sendName: string; query: string; offSeason: boolean }) {
  const signedIn = useSignedIn();
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/saturday", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ day, q: query }) }).catch(() => null);
    const b = await res?.json().catch(() => null);
    setBusy(false);
    if (res?.status === 401) return setAsking(true); // signed out elsewhere: ask for the phone
    if (!res?.ok || !b?.ok) return setError(b?.error ?? "Couldn't save that. Try again in a minute.");
    setDone(true);
  }

  if (done) {
    return (
      <div className="alert-box done" role="status">
        <b>You&apos;re set</b>
        <p>
          We&apos;ll text you every {sendName} evening with the best places to play {dayName}.{" "}
          {offSeason ? "Texts start when courses open." : ""} Change or pause it in <Link href="/alerts">Alerts</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="alert-box">
      <b>Play most {dayName}s?</b>
      <p>
        Get <b>weekly picks</b>: every {sendName} evening, a text with who has open tee times for this search, and the price.{offSeason && " Starts when courses open."}
      </p>
      <SampleText kind="picks" day={dayName.slice(0, 3)} />
      {asking ? (
        <PhoneSignIn button="Text me" onDone={save} />
      ) : (
        <div className="alert-row">
          <button className="btn" type="button" disabled={busy} onClick={() => (signedIn ? save() : setAsking(true))}>
            {busy ? "Saving…" : `Text me ${dayName} picks`}
          </button>
        </div>
      )}
      {error && <p className="alert-err">{error}</p>}
    </div>
  );
}
