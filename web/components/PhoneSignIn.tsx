"use client";
// Phone number, then the 6-digit code we text. The same two steps sign up a new
// golfer and sign in a returning one; there are no passwords.
import Link from "next/link";
import { useState } from "react";

function formatPhone(v: string): string {
  const d = v.replace(/\D/g, "").replace(/^1(?=\d)/, "").slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export default function PhoneSignIn({ button = "Text me a code", onDone }: { button?: string; onDone: () => void }) {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [testCode, setTestCode] = useState(""); // preview test mode only

  async function post(url: string, body: object) {
    setBusy(true);
    setError("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const b = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok || !b?.ok) {
      setError(b?.error ?? "Something went wrong. Try again in a minute.");
      return null;
    }
    return b;
  }

  async function sendCode(e?: React.FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    const website = (e?.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value;
    const b = await post("/api/auth/start", { phone, website });
    if (b) {
      setTestCode(b.testCode ?? "");
      setCode("");
      setStep("code");
    }
  }

  async function checkCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (await post("/api/auth/verify", { phone, code })) onDone();
  }

  if (step === "code") {
    return (
      <form className="signin" onSubmit={checkCode}>
        <p className="signin-lead">We texted a 6-digit code to {phone}.</p>
        {testCode && <p className="test-note">Test mode (preview only): no text was sent. Your code is <b>{testCode}</b>.</p>}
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

  return (
    <form className="signin" onSubmit={sendCode}>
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
          {busy ? "Sending…" : button}
        </button>
      </div>
      <input className="hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {error && <p className="alert-err">{error}</p>}
      {/* Carriers require this consent wording next to the button. */}
      <p className="small muted consent">
        Automated texts from 518 Tee Times for the alerts you set. Msg &amp; data rates may apply. Reply STOP to end, HELP for help. See <Link href="/terms">Terms</Link> and{" "}
        <Link href="/privacy">Privacy</Link>.
      </p>
    </form>
  );
}
