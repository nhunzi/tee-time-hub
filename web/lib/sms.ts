// Text messages through Twilio. Needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and
// TWILIO_FROM (the approved number, or a Messaging Service id starting "MG") in
// Vercel. Without them it only logs, so the app runs anywhere.
import { createHmac, timingSafeEqual } from "node:crypto";

// US numbers only: "(518) 555-0123", "518.555.0123", "+1 518 555 0123" -> "+15185550123".
export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  const ten = d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
  if (ten.length !== 10 || /^[01]/.test(ten) || /^\d{3}[01]/.test(ten)) return null;
  return `+1${ten}`;
}

export function prettyPhone(e164: string): string {
  const t = e164.slice(2);
  return `(${t.slice(0, 3)}) ${t.slice(3, 6)}-${t.slice(6)}`;
}

// Plain-text characters only. One fancy character (·, –, °, curly quote) switches the
// whole text to a format with 70 characters per segment instead of 160, which
// doubles the cost.
export function gsmSafe(s: string): string {
  return s
    .replace(/[·•]/g, "-")
    .replace(/[–—]/g, "-")
    .replace(/°/g, "F")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E\n]/g, "");
}

export async function sendSms(to: string, body: string): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  const text = gsmSafe(body);
  if (!sid || !token || !from) {
    console.log(`sms (no Twilio keys) to ${to.slice(0, 5)}…: ${text}`);
    return false;
  }
  const form = new URLSearchParams({ To: to, Body: text });
  form.set(from.startsWith("MG") ? "MessagingServiceSid" : "From", from);
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  if (!res.ok) {
    const body = await res.text();
    console.error("sms failed:", res.status, body);
    try {
      const e = JSON.parse(body);
      lastSmsError = `Twilio error ${e.code ?? res.status}: ${e.message ?? "unknown"}`;
    } catch {
      lastSmsError = `Twilio error ${res.status}`;
    }
  }
  return res.ok;
}

// The last Twilio error, shown on the preview site (never Production) to debug setup.
export let lastSmsError = "";

// Twilio signs each incoming webhook: HMAC-SHA1 of the URL plus the sorted form
// fields, keyed with the auth token. Rejects anything not from Twilio.
export function validTwilioSignature(url: string, params: Record<string, string>, signature: string | null): boolean {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token || !signature) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const expected = createHmac("sha1", token).update(data).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
