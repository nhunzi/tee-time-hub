"use client";
// "Play most Saturdays?" box under the results: saves this search and emails its
// top courses every week. The email isn't used until its owner confirms it.
import { useState } from "react";

export default function AlertSignup({ day, dayName, sendName, query, offSeason }: { day: number; dayName: string; sendName: string; query: string; offSeason: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "confirmed" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const website = (e.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value;
    const res = await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, day, q: query, website }),
    }).catch(() => null);
    const b = await res?.json().catch(() => null);
    if (res?.ok && b?.ok) setState(b.confirmed ? "confirmed" : "sent");
    else {
      setError(b?.error ?? "Couldn't save that. Try again in a minute.");
      setState("error");
    }
  }

  if (state === "sent" || state === "confirmed") {
    return (
      <div className="alert-box done" role="status">
        <b>{state === "sent" ? "Check your email" : "Updated"}</b>
        <p>
          {state === "sent"
            ? `Tap the link we sent to ${email} to start your ${dayName} picks.`
            : `Your ${dayName} picks now use this search.`}
        </p>
      </div>
    );
  }

  return (
    <form className="alert-box" onSubmit={submit}>
      <b>Play most {dayName}s?</b>
      <p>
        Get the top 5 for this search every {sendName} evening, with prices and the forecast.
        {offSeason && " Starts when courses open."}
      </p>
      <div className="alert-row">
        <input
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@email.com"
          aria-label="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="btn" type="submit" disabled={state === "sending"}>
          {state === "sending" ? "Saving…" : "Email me"}
        </button>
      </div>
      <input className="hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {state === "error" && <p className="alert-err">{error}</p>}
      <p className="small muted">Just this email, nothing else. Stop any time.</p>
    </form>
  );
}
