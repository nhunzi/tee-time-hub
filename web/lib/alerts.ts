// Weekly picks: a golfer saves a search and gets its top courses by email two days
// before the day they usually play. Only the email and the saved search are kept;
// stopping deletes the row. Without a database or an email key it only logs.
import { randomUUID } from "node:crypto";
import { db } from "./db.ts";
import { readFilters, search, type Result } from "./search.ts";
import { addDays, longDayLabel, todayIn, weekday } from "./dates.ts";
import { bookAction } from "./courses.ts";
import { getRegion } from "./regions.ts";

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const LEAD_DAYS = 2; // email goes out this many days before the play day
export const PICKS = 5;

export type Alert = { id: string; email: string; query: string; play_day: number; confirmed_at: Date | null };

let ready: Promise<unknown> | null = null;
function table(sql: NonNullable<ReturnType<typeof db>>) {
  ready ??= sql`
    create table if not exists alerts (
      id text primary key,
      email text not null,
      query text not null,
      play_day smallint not null,
      created_at timestamptz not null default now(),
      confirmed_at timestamptz,
      last_sent date
    )`
    .then(() => sql`create index if not exists alerts_day on alerts (play_day) where confirmed_at is not null`)
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

// The saved search, without the date: the date is picked fresh each week.
export function cleanQuery(q: string): string {
  const keep = ["r", "o", "lat", "lng", "t", "p", "max", "h", "drive", "lv", "dry"];
  const src = new URLSearchParams(q);
  const out = new URLSearchParams();
  for (const k of keep) {
    const v = src.get(k);
    if (v && v.length < 40) out.set(k, v);
  }
  return out.toString();
}

export function sendDay(playDay: number): string {
  return DAYS[(playDay - LEAD_DAYS + 7) % 7];
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
export function validEmail(e: string): boolean {
  return EMAIL.test(e);
}

// New signup, or a repeat for the same email and day (replaces the search, keeps confirmation).
export async function saveAlert(email: string, query: string, playDay: number): Promise<{ id: string; confirmed: boolean } | null> {
  const sql = db();
  if (!sql) {
    console.log("alert signup (no database)", playDay, query);
    return { id: randomUUID(), confirmed: false };
  }
  await table(sql);
  const e = email.trim().toLowerCase();
  const [old] = await sql<Alert[]>`select * from alerts where email = ${e} and play_day = ${playDay}`;
  if (old) {
    await sql`update alerts set query = ${query} where id = ${old.id}`;
    return { id: old.id, confirmed: !!old.confirmed_at };
  }
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from alerts where email = ${e}`;
  if (n >= 7) return null; // one per day of the week is plenty
  const id = randomUUID();
  await sql`insert into alerts (id, email, query, play_day) values (${id}, ${e}, ${query}, ${playDay})`;
  return { id, confirmed: false };
}

export async function getAlert(id: string): Promise<Alert | null> {
  const sql = db();
  if (!sql || !/^[0-9a-f-]{36}$/.test(id)) return null;
  await table(sql);
  const [a] = await sql<Alert[]>`select * from alerts where id = ${id}`;
  return a ?? null;
}

export async function confirmAlert(id: string): Promise<Alert | null> {
  const sql = db();
  if (!sql || !/^[0-9a-f-]{36}$/.test(id)) return null;
  await table(sql);
  const [a] = await sql<Alert[]>`update alerts set confirmed_at = coalesce(confirmed_at, now()) where id = ${id} returning *`;
  return a ?? null;
}

export async function deleteAlert(id: string): Promise<boolean> {
  const sql = db();
  if (!sql || !/^[0-9a-f-]{36}$/.test(id)) return false;
  await table(sql);
  const rows = await sql`delete from alerts where id = ${id} returning id`;
  return rows.length > 0;
}

// Plain words for the saved search: "2 players · 2pm–6pm · under $50 · from Saratoga Springs".
export function describe(query: string): string {
  const f = readFilters(Object.fromEntries(new URLSearchParams(query)));
  const hr = (h: number) => (h === 12 ? "noon" : h > 12 ? `${h - 12}pm` : `${h}am`);
  const parts = [`${f.players} player${f.players > 1 ? "s" : ""}`];
  if (f.range.from > 6 || f.range.to < 20) parts.push(`${hr(f.range.from)}–${hr(f.range.to)}`);
  if (f.maxPrice) parts.push(`under $${f.maxPrice}`);
  if (f.holes) parts.push(`${f.holes} holes`);
  if (f.maxDrive) parts.push(`within ${f.maxDrive} min`);
  parts.push(`from ${f.origin.label}`);
  return parts.join(" · ");
}

export type Digest = { date: string; dayName: string; picks: Result[]; openCount: number; resultsUrl: string };

export async function buildDigest(query: string, date: string, site: string): Promise<Digest> {
  const f = readFilters({ ...Object.fromEntries(new URLSearchParams(query)), d: date });
  const { results, openCount } = await search(f);
  const picks = results.filter((r) => r.open).slice(0, PICKS);
  return { date, dayName: DAYS[weekday(date)], picks, openCount, resultsUrl: `${site}/results?${query}&d=${date}` };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Email HTML: inline styles only (mail apps drop stylesheets), Fairway colours, no images.
export function digestEmail(d: Digest, a: { id: string; query: string }, site: string): { subject: string; html: string; text: string } {
  const where = describe(a.query);
  const stop = `${site}/alerts/stop?t=${a.id}`;
  const subject = `${d.dayName} golf: ${d.picks.length} picks for ${longDayLabel(d.date).replace(/^\w+, /, "")}`;
  const rows = d.picks
    .map((r) => {
      const c = r.course;
      const price = r.price.amount != null ? `$${r.price.amount}` : "Rates not posted";
      const wx = r.weather ? `${r.weather.temp}°${r.weather.rain >= 30 ? ` · ${r.weather.rain}% rain` : r.weather.wind >= 13 ? ` · wind ${r.weather.wind} mph` : ""}` : "";
      const book = bookAction(c);
      const page = `${site}/course/${c.id}?${a.query}&d=${d.date}`;
      const btn = book.href
        ? `<a href="${esc(book.href)}" style="display:inline-block;background:#1f7a3e;color:#fff;text-decoration:none;font-weight:600;padding:8px 14px;border-radius:10px">${esc(book.label)}</a>`
        : "";
      return `<tr><td style="padding:14px 0;border-top:1px solid #dfe6dc">
        <a href="${esc(page)}" style="color:#13261a;font-size:17px;font-weight:700;text-decoration:none">${esc(c.name)}</a>
        <div style="color:#56645a;font-size:14px;margin-top:3px">${esc(c.city)} · ${r.drive} min drive${wx ? ` · ${wx}` : ""}</div>
      </td><td style="padding:14px 0 14px 12px;border-top:1px solid #dfe6dc;text-align:right;white-space:nowrap">
        <div style="color:#13261a;font-size:18px;font-weight:700;margin-bottom:6px">${price}</div>${btn}
      </td></tr>`;
    })
    .join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f6f8f4;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#13261a">
<div style="max-width:560px;margin:0 auto;padding:24px 18px">
  <div style="font-size:15px;font-weight:700;color:#1f7a3e;margin-bottom:14px">518 Tee Times</div>
  <h1 style="font-size:24px;margin:0 0 4px">Where to play ${esc(longDayLabel(d.date))}</h1>
  <div style="color:#56645a;font-size:14px;margin-bottom:10px">${esc(where)}</div>
  <table style="width:100%;border-collapse:collapse">${rows}</table>
  <p style="margin:18px 0"><a href="${esc(d.resultsUrl)}" style="color:#1f7a3e;font-weight:600">See all ${d.openCount} open courses</a></p>
  <p style="color:#56645a;font-size:12px;line-height:1.5;border-top:1px solid #dfe6dc;padding-top:12px">
    You get this every ${sendDay(weekday(d.date))} because you asked for ${d.dayName} picks on 518 Tee Times.
    Prices are each course's posted rates. <a href="${esc(stop)}" style="color:#56645a">Stop these emails</a>
  </p>
</div></body></html>`;
  const text = [
    `Where to play ${longDayLabel(d.date)}`,
    where,
    "",
    ...d.picks.map((r) => `${r.course.name} · ${r.price.amount != null ? `$${r.price.amount}` : "Rates not posted"} · ${r.drive} min · ${site}/course/${r.course.id}?${a.query}&d=${d.date}`),
    "",
    `All open courses: ${d.resultsUrl}`,
    `Stop these emails: ${stop}`,
  ].join("\n");
  return { subject, html, text };
}

export function confirmEmail(a: { id: string; query: string; play_day: number }, site: string) {
  const link = `${site}/alerts/confirm?t=${a.id}`;
  const day = DAYS[a.play_day];
  const subject = `Confirm your ${day} golf picks`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f8f4;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#13261a">
<div style="max-width:560px;margin:0 auto;padding:24px 18px">
  <div style="font-size:15px;font-weight:700;color:#1f7a3e;margin-bottom:14px">518 Tee Times</div>
  <p style="font-size:16px">Every ${sendDay(a.play_day)} evening we'll email the best places to play that ${day}: ${esc(describe(a.query))}.</p>
  <p><a href="${esc(link)}" style="display:inline-block;background:#1f7a3e;color:#fff;text-decoration:none;font-weight:600;padding:10px 16px;border-radius:10px">Yes, send them</a></p>
  <p style="color:#56645a;font-size:12px">If you didn't ask for this, ignore this email and nothing will be sent.</p>
</div></body></html>`;
  const text = `Every ${sendDay(a.play_day)} evening we'll email the best places to play that ${day}: ${describe(a.query)}.\n\nConfirm: ${link}\n\nIf you didn't ask for this, ignore this email.`;
  return { subject, html, text };
}

// Resend (resend.com). Needs RESEND_API_KEY and ALERTS_FROM in Vercel; logs otherwise.
export async function sendEmail(to: string, m: { subject: string; html: string; text: string }, stopUrl?: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log("email (no RESEND_API_KEY):", m.subject);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.ALERTS_FROM ?? "518 Tee Times <picks@518teetimes.com>",
      to,
      subject: m.subject,
      html: m.html,
      text: m.text,
      headers: stopUrl ? { "List-Unsubscribe": `<${stopUrl}>` } : undefined,
    }),
  });
  if (!res.ok) console.error("email failed:", res.status, await res.text());
  return res.ok;
}

// The daily job: everyone whose play day is LEAD_DAYS from today, not yet sent today.
export async function sendDue(site: string): Promise<{ due: number; sent: number; skipped: number }> {
  const sql = db();
  if (!sql) return { due: 0, sent: 0, skipped: 0 };
  await table(sql);
  const today = todayIn(getRegion(undefined).timeZone);
  const date = addDays(today, LEAD_DAYS);
  const due = await sql<Alert[]>`
    select * from alerts
    where confirmed_at is not null and play_day = ${weekday(date)} and (last_sent is null or last_sent < ${today})`;
  let sent = 0;
  let skipped = 0;
  for (const a of due) {
    const d = await buildDigest(a.query, date, site);
    // Nothing open (off season): send nothing rather than an empty email.
    if (d.picks.length === 0) {
      skipped++;
      continue;
    }
    const ok = await sendEmail(a.email, digestEmail(d, a, site), `${site}/alerts/stop?t=${a.id}`);
    if (ok) {
      sent++;
      await sql`update alerts set last_sent = ${today} where id = ${a.id}`;
    }
  }
  return { due: due.length, sent, skipped };
}

export function siteUrl(req?: Request): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (req) return new URL(req.url).origin;
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return prod ? `https://${prod}` : "http://localhost:3000";
}
