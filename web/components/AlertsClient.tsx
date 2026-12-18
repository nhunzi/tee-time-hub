"use client";
// Small interactive bits of the My alerts page: signing in, and the demo opening.
import { useRouter } from "next/navigation";
import { useState } from "react";
import PhoneSignIn from "./PhoneSignIn";

export function SignInHere() {
  const router = useRouter();
  return <PhoneSignIn onDone={() => router.refresh()} />;
}

export function SimulateOpening() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const res = await fetch("/api/watches/simulate", { method: "POST" }).catch(() => null);
    const b = await res?.json().catch(() => null);
    setBusy(false);
    setText(b?.ok ? b.text : b?.error ?? "Couldn't run the demo.");
    router.refresh(); // so the test outbox below shows the new text
  }
  return (
    <div className="demo">
      <button type="button" className="btn alt" onClick={run} disabled={busy}>{busy ? "Sending…" : "Simulate an opening"}</button>
      <p className="small muted">Demo only: pretends a time opened on your first watch and sends the real text.</p>
      {text && <div className="sms-preview">{text}</div>}
    </div>
  );
}
