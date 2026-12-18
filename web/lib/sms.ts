// Text messages through Twilio. Needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and
// TWILIO_FROM (the approved number, or a Messaging Service id starting "MG") in
// Vercel. Without them it only logs, so the app runs anywhere.
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./db.ts";

// Test mode (preview only, never Production): texts go to a "test outbox" table
// shown on the Alerts page instead of to phones, and sign-in codes show on screen.
// For trying the whole flow before a texting number is approved.
// Turned on by SMS_TEST_MODE=1 in Vercel's Preview environment.
export function smsTestMode(): boolean {
  return process.env.SMS_TEST_MODE === "1" && process.env.VERCEL_ENV !== "production";
}

let outboxReady: Promise<unknown> | null = null;
async function toOutbox(to: string, text: string): Promise<boolean> {
  const sql = db();
  if (!sql) return true;
  outboxReady ??= sql`create table if not exists test_outbox (
    id bigserial primary key, phone text not null, body text not null, sent_at timestamptz not null default now())`;
  await outboxReady;
  await sql`insert into test_outbox (phone, body) values (${to}, ${text})`;
  return true;
}

export async function testOutbox(phone: string): Promise<{ body: string; sent_at: Date }[]> {
  const sql = db();
  if (!sql || !smsTestMode()) return [];
  outboxReady ??= sql`create table if not exists test_outbox (
    id bigserial primary key, phone text not null, body text not null, sent_at timestamptz not null default now())`;
  await outboxReady;
  return sql<{ body: string; sent_at: Date }[]>`select body, sent_at from test_outbox where phone = ${phone} order by id desc limit 10`;
}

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
  if (smsTestMode()) return toOutbox(to, text);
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
