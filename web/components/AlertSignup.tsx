"use client";
// "Play most Saturdays?" box under the results: saves this search and texts its
// top courses every week. Phone first (a 6-digit code confirms the number), with
// email as a smaller option.
import Link from "next/link";
import { useState } from "react";

type Step = "phone" | "code" | "email" | "done-text" | "done-email" | "updated-email";

// Formats as the golfer types: 5185550123 -> (518) 555-0123
function formatPhone(v: string): string {
  const d = v.replace(/\D/g, "").replace(/^1(?=\d)/, "").slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export default function AlertSignup({ day, dayName, sendName, query, offSeason }: { day: number; dayName: string; sendName: string; query: string; offSeason: boolean }) {
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function post(url: string, body: object) {
    setBusy(true);
    setError("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const b = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok || !b?.ok) {
      setError(b?.error ?? "Couldn't save that. Try again in a minute.");
      return null;
    }
    return b;
  }

  async function sendCode(e?: React.FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    const website = (e?.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value;
    const b = await post("/api/alerts", { phone, day, q: query, website });
    if (b) {
      setId(b.id);
      setCode("");
      setStep("code");
    }
  }

  async function checkCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (await post("/api/alerts/verify", { id, code })) setStep("done-text");
  }

  async function sendEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const website = (e.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value;
    const b = await post("/api/alerts", { email, day, q: query, website });
    if (b) setStep(b.confirmed ? "updated-email" : "done-email");
  }

  const when = offSeason ? "Texts start when courses open." : `First one ${sendName} evening.`;

  if (step === "done-text" || step === "done-email" || step === "updated-email") {
    return (
      <div className="alert-box done" role="status">
        <b>{step === "done-email" ? "Check your email" : "You're set"}</b>
        <p>
          {step === "done-text" && `We'll text ${phone} every ${sendName} evening with the best places to play ${dayName}. ${when} Reply STOP any time.`}
          {step === "done-email" && `Tap the link we sent to ${email} to start your ${dayName} picks.`}
          {step === "updated-email" && `Your ${dayName} picks now use this search.`}
        </p>
      </div>
    );
  }

  if (step === "code") {
    return (
      <form className="alert-box" onSubmit={checkCode}>
        <b>Enter the code</b>
        <p>We texted a 6-digit code to {phone}.</p>
        <div className="alert-row">
          <input
            className="code"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            placeholder="123456"
            aria-label="6-digit code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          />
          <button className="btn" type="submit" disabled={busy || code.length !== 6}>
            {busy ? "Checking…" : "Confirm"}
          </button>
        </div>
        {error && <p className="alert-err">{error}</p>}
        <p className="alert-alt">
          <button type="button" className="linkish" onClick={() => sendCode()} disabled={busy}>Send a new code</button>
          {" · "}
          <button type="button" className="linkish" onClick={() => { setStep("phone"); setError(""); }}>Change number</button>
        </p>
      </form>
    );
  }

  if (step === "email") {
    return (
      <form className="alert-box" onSubmit={sendEmail}>
        <b>Play most {dayName}s?</b>
        <p>Get the top 5 for this search by email every {sendName} evening.{offSeason && " Starts when courses open."}</p>
        <div className="alert-row">
          <input type="email" required autoComplete="email" inputMode="email" placeholder="you@email.com" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Email me"}</button>
        </div>
        <input className="hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        {error && <p className="alert-err">{error}</p>}
        <p className="alert-alt">
          <button type="button" className="linkish" onClick={() => { setStep("phone"); setError(""); }}>Get a text instead</button>
        </p>
      </form>
    );
  }

  return (
    <form className="alert-box" onSubmit={sendCode}>
      <b>Play most {dayName}s?</b>
      <p>Get a text every {sendName} evening with the 3 best places to play for this search.{offSeason && " Starts when courses open."}</p>
      <div className="alert-row">
        <input
          type="tel"
          required
          autoComplete="tel-national"
          inputMode="tel"
          placeholder="(518) 555-0123"
          aria-label="Mobile number"
          value={phone}
          onChange={(e) => setPhone(formatPhone(e.target.value))}
        />
        <button className="btn" type="submit" disabled={busy || phone.replace(/\D/g, "").length !== 10}>
          {busy ? "Sending…" : "Text me"}
        </button>
      </div>
      <input className="hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {error && <p className="alert-err">{error}</p>}
      {/* Carriers require this consent wording next to the button. */}
      <p className="small muted consent">
        About 1 automated text a week from 518 Tee Times. Msg &amp; data rates may apply. Reply STOP to end, HELP for help. See <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link>.
      </p>
      <p className="alert-alt">
        <button type="button" className="linkish" onClick={() => { setStep("email"); setError(""); }}>Prefer email?</button>
      </p>
    </form>
  );
}
