// Two kinds of texts, both tied to a phone-number account (lib/auth.ts):
//
// 1. Saturday text (named after the golfer's day): two days before the day they
//    usually play, the 3 best courses for their saved search.
// 2. Tee time alerts ("Watch"): pick courses, days, a time window and players; we
//    text the moment a matching time opens. Needs live tee sheets, which come only
//    from official APIs or a course's consent. Until then it runs on sample tee
//    times, and openings are simulated from the My alerts page.
import { courseName } from "./courseName";
import { randomUUID } from "node:crypto";
import { accountDb, newSlug } from "./auth.ts";
import { readFilters, search, type Result } from "./search.ts";
import { addDays, longDayLabel, todayIn, weekday } from "./dates.ts";
import { getCourse, type Course } from "./courses.ts";
import { getRegion } from "./regions.ts";
import { providerFor, type TeeTime } from "./providers.ts";
import { nowMinuteIn, openForSamples, sampleSheet, sampleTeeTimesOn } from "./sampleTeeTimes.ts";
import { sendSms } from "./sms.ts";

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const LEAD_DAYS = 2; // the Saturday text goes out this many days before the play day
export const TEXT_PICKS = 3;
const WATCH_DAYS_AHEAD = 7; // how far ahead a watch looks for openings
const TZ = getRegion(undefined).timeZone;

export type SaturdayText = { id: string; user_id: string; play_day: number; query: string; slug: string; paused: boolean; last_sent: Date | null };
export type Watch = { id: string; user_id: string; course_ids: string[]; play_days: number[]; hour_from: number; hour_to: number; min_from: number | null; min_to: number | null; players: number; paused: boolean };

export function sendDay(playDay: number): string {
  return DAYS[(playDay - LEAD_DAYS + 7) % 7];
}

// The saved search, without the date: the date is picked fresh each week.
export function cleanQuery(q: string): string {
  const keep = ["r", "o", "lat", "lng", "t", "p", "max", "h", "drive", "lv", "dry", "c"];
  const src = new URLSearchParams(q);
  const out = new URLSearchParams();
  for (const k of keep) {
    const v = src.get(k);
    if (v && v.length < (k === "c" ? 600 : 40)) out.set(k, v);
  }
  return out.toString();
}

export const hourText = (h: number) => (h === 12 ? "noon" : h === 24 || h === 0 ? "midnight" : h > 12 ? `${h - 12}pm` : `${h}am`);

// Plain words for a saved search: "2 players · 2pm–6pm · under $50 · from Saratoga Springs".
export function describe(query: string): string {
  const f = readFilters(Object.fromEntries(new URLSearchParams(query)));
  const parts = [`${f.players} player${f.players > 1 ? "s" : ""}`];
  if (f.range.from > 6 || f.range.to < 20) parts.push(`${hourText(f.range.from)}–${hourText(f.range.to)}`);
  if (f.maxPrice) parts.push(`under $${f.maxPrice}`);
  if (f.holes) parts.push(`${f.holes} holes`);
  if (f.maxDrive) parts.push(`within ${f.maxDrive} min`);
  if (f.courses?.length) parts.push(f.courses.length <= 3 ? `at ${f.courses.map((id) => courseName(getCourse(id)?.name ?? id)).join(", ")}` : `at your ${f.courses.length} courses`);
  else if (f.origin) parts.push(`from ${f.origin.label}`);
  return parts.join(" · ");
}

// ---------- Saturday text ----------

// One per day of the week; saving again for the same day replaces the search.
export async function saveSaturdayText(userId: string, query: string, playDay: number): Promise<SaturdayText | null> {
  const sql = await accountDb();
  if (!sql) return null;
  const [t] = await sql<SaturdayText[]>`
    insert into saturday_texts (id, user_id, play_day, query, slug) values (${randomUUID()}, ${userId}, ${playDay}, ${query}, ${newSlug()})
    on conflict (user_id, play_day) do update set query = excluded.query, paused = false
    returning *`;
  return t;
}

export type Digest = { date: string; dayName: string; picks: Result[]; openCount: number };

export async function buildDigest(query: string, date: string): Promise<Digest> {
  const f = readFilters({ ...Object.fromEntries(new URLSearchParams(query)), d: date });
  const { results, openCount } = await search(f);
  // Availability first: courses with a time open for the group, in Recommended order.
  // Courses without a tee sheet to read (times null) only fill in after them.
  const open = results.filter((r) => r.open && r.times?.length !== 0);
  const withTimes = open.filter((r) => r.times?.length);
  const picks = [...withTimes, ...open.filter((r) => !r.times)].slice(0, TEXT_PICKS);
  return { date, dayName: DAYS[weekday(date)], picks, openCount };
}

const bareSite = (site: string) => site.replace(/^https?:\/\//, "");
const shortName = (n: string) => n.replace(/\s*\(.*?\)/g, "").replace(/ (Golf Club|Golf Course|Country Club|Golf & CC)$/, "");
const monthDay = (date: string) => longDayLabel(date).replace(/^\w+, (\w{3})\w* /, "$1 "); // "Dec 19"

// Plain characters only (see lib/sms.ts), about 200 characters: two text segments.
export function digestText(d: Digest, t: { slug: string; query: string }, site: string): string {
  const f = readFilters(Object.fromEntries(new URLSearchParams(t.query)));
  const head = `518 Tee Times: ${SHORT_DAYS[weekday(d.date)]} ${monthDay(d.date)}, ${f.players} player${f.players > 1 ? "s" : ""}`;
  // Each pick: the open times (first three), then the price. Availability is what these golfers want.
  const lines = d.picks.map((r, i) => {
    const times = r.times?.length ? ` ${r.times.slice(0, 3).map((x) => clock(x.start.slice(11, 16))).join(", ")}${r.times.length > 3 ? ` +${r.times.length - 3}` : ""}` : "";
    return `${i + 1}. ${shortName(r.course.name)}${times}${r.price.amount != null ? ` - $${r.price.amount}` : ""}`;
  });
  return [head, ...lines, `All open: ${bareSite(site)}/p/${t.slug}`, "Reply STOP to end"].join("\n");
}

// The daily job: every Saturday text whose play day is LEAD_DAYS away, not sent yet today.
export async function sendSaturdayTexts(site: string): Promise<{ due: number; sent: number; skipped: number }> {
  const sql = await accountDb();
  if (!sql) return { due: 0, sent: 0, skipped: 0 };
  const today = todayIn(TZ);
  const date = addDays(today, LEAD_DAYS);
  const due = await sql<(SaturdayText & { phone: string })[]>`
    select t.*, u.phone from saturday_texts t join users u on u.id = t.user_id
    where not t.paused and t.play_day = ${weekday(date)} and (t.last_sent is null or t.last_sent < ${today})`;
  let sent = 0;
  let skipped = 0;
  for (const t of due) {
    const d = await buildDigest(t.query, date);
    if (d.picks.length === 0) {
      skipped++; // off season: nothing open, so send nothing
      continue;
    }
    if (await sendSms(t.phone, digestText(d, t, site))) {
      sent++;
      await sql`update saturday_texts set last_sent = ${today} where id = ${t.id}`;
    }
  }
  return { due: due.length, sent, skipped };
}

export async function saturdayTextBySlug(slug: string): Promise<SaturdayText | null> {
  const sql = await accountDb();
  if (!sql || !/^[A-Za-z0-9]{7}$/.test(slug)) return null;
  const [t] = await sql<SaturdayText[]>`select * from saturday_texts where slug = ${slug}`;
  return t ?? null;
}

// ---------- Tee time alerts (watches) ----------

// from and to are minutes after midnight: 480 = 8:00am.
export type WatchInput = { courseIds: string[]; days: number[]; from: number; to: number; players: number };

// A watch's window in minutes (older rows only have whole hours).
export const watchFrom = (w: Pick<Watch, "min_from" | "hour_from">) => w.min_from ?? w.hour_from * 60;
export const watchTo = (w: Pick<Watch, "min_to" | "hour_to">) => w.min_to ?? w.hour_to * 60;

// "8am", "8:30am", "noon", "12:15pm".
export function minuteText(m: number): string {
  const h = Math.floor(m / 60), mm = m % 60;
  if (h === 12 && !mm) return "noon";
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}

export function cleanWatch(b: unknown): WatchInput | null {
  const o = b as Record<string, unknown>;
  const courseIds = Array.isArray(o?.courseIds) ? [...new Set(o.courseIds.filter((id): id is string => typeof id === "string" && !!getCourse(id)))] : [];
  const days = Array.isArray(o?.days) ? [...new Set(o.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  const from = Number(o?.from);
  const to = Number(o?.to);
  const players = Number(o?.players);
  if (!courseIds.length || courseIds.length > 10 || !days.length) return null;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 5 * 60 || to > 21 * 60 || from >= to) return null;
  if (!Number.isInteger(players) || players < 1 || players > 4) return null;
  return { courseIds, days, from, to, players };
}

// Open times at a course on a day for this many players, inside the window (minutes).
// A real provider when the course has one, else sample tee times when they're on.
async function openTimes(c: Course, date: string, players: number, from: number, to: number): Promise<TeeTime[]> {
  const provider = providerFor(c);
  let sheet: TeeTime[] = [];
  if (provider) sheet = await provider.teeTimes(c, date, players);
  else if (sampleTeeTimesOn() && openForSamples(c, date)) sheet = sampleSheet(c, date, todayIn(TZ), nowMinuteIn(TZ));
  return sheet.filter((t) => {
    const m = Number(t.start.slice(11, 13)) * 60 + Number(t.start.slice(14, 16));
    return t.players >= players && m >= from && m < to;
  });
}

function watchDates(w: { play_days: number[] }): string[] {
  const today = todayIn(TZ);
  return Array.from({ length: WATCH_DAYS_AHEAD }, (_, i) => addDays(today, i)).filter((d) => w.play_days.includes(weekday(d)));
}

// Saves a watch and records what's already open, so only new openings are texted.
export async function saveWatch(userId: string, w: WatchInput): Promise<Watch | null> {
  const sql = await accountDb();
  if (!sql) return null;
  // The same watch twice (a double tap, or saving again) keeps the first one.
  const [same] = await sql<Watch[]>`
    select * from watches where user_id = ${userId} and course_ids @> ${w.courseIds} and course_ids <@ ${w.courseIds}
      and play_days = ${w.days} and coalesce(min_from, hour_from * 60) = ${w.from} and coalesce(min_to, hour_to * 60) = ${w.to} and players = ${w.players}`;
  if (same) {
    if (same.paused) await sql`update watches set paused = false where id = ${same.id}`;
    return same;
  }
  const [watch] = await sql<Watch[]>`
    insert into watches (id, user_id, course_ids, play_days, hour_from, hour_to, min_from, min_to, players)
    values (${randomUUID()}, ${userId}, ${w.courseIds}, ${w.days}, ${Math.floor(w.from / 60)}, ${Math.ceil(w.to / 60)}, ${w.from}, ${w.to}, ${w.players}) returning *`;
  await recordOpenings(watch, false);
  return watch;
}

type Opening = { slug: string; course: Course; date: string; time: string; spots: number };

// Finds open times this watch hasn't seen before and stores them. Returns the new ones.
async function recordOpenings(w: Watch, notify: boolean): Promise<Opening[]> {
  const sql = await accountDb();
  if (!sql) return [];
  const fresh: Opening[] = [];
  for (const id of w.course_ids) {
    const c = getCourse(id);
    if (!c) continue;
    for (const date of watchDates(w)) {
      for (const t of await openTimes(c, date, w.players, watchFrom(w), watchTo(w))) {
        const slug = newSlug(8);
        const rows = await sql`
          insert into watch_slots (slug, watch_id, course_id, tee_date, tee_time, texted)
          values (${slug}, ${w.id}, ${id}, ${date}, ${t.start.slice(11, 16)}, ${notify})
          on conflict (watch_id, course_id, tee_date, tee_time) do nothing returning slug`;
        if (rows.length) fresh.push({ slug, course: c, date, time: t.start.slice(11, 16), spots: t.players });
      }
    }
  }
  return fresh;
}

const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
};

// "518 Tee Times: Eagle Crest, Sat Dec 19 / 8:10am just opened for 2. First to book gets it: ..."
export function watchText(o: Opening[], players: number, site: string): string {
  const first = o[0];
  const times = o.slice(0, 3).map((x) => clock(x.time)).join(", ");
  const more = o.length > 3 ? ` +${o.length - 3} more` : "";
  return [
    `518 Tee Times: ${shortName(first.course.name)}, ${SHORT_DAYS[weekday(first.date)]} ${monthDay(first.date)}`,
    `${times}${more} just opened for ${players}. First to book gets it:`,
    `${bareSite(site)}/o/${first.slug}`,
    "Reply STOP to end",
  ].join("\n");
}

// One text per course per day, listing up to 3 new times.
async function textOpenings(phone: string, w: Watch, fresh: Opening[], site: string): Promise<string[]> {
  const groups = new Map<string, Opening[]>();
  for (const o of fresh) groups.set(`${o.course.id}|${o.date}`, [...(groups.get(`${o.course.id}|${o.date}`) ?? []), o]);
  const texts: string[] = [];
  for (const g of groups.values()) {
    const body = watchText(g.sort((a, b) => a.time.localeCompare(b.time)), w.players, site);
    await sendSms(phone, body);
    texts.push(body);
  }
  return texts;
}

// The check job: every active watch, every course, every matching day. Meant to run
// every few minutes once a live tee sheet feed exists; samples never change on their
// own, so with samples this finds nothing new.
export async function checkWatches(site: string): Promise<{ watches: number; texts: number }> {
  const sql = await accountDb();
  if (!sql) return { watches: 0, texts: 0 };
  const all = await sql<(Watch & { phone: string })[]>`select w.*, u.phone from watches w join users u on u.id = w.user_id where not w.paused`;
  let texts = 0;
  for (const w of all) {
    const fresh = await recordOpenings(w, true);
    if (fresh.length) texts += (await textOpenings(w.phone, w, fresh, site)).length;
  }
  return { watches: all.length, texts };
}

// Demo only (sample tee times on): pretend a time opened on the user's first active
// watch and send the exact text a real opening would.
export async function simulateOpening(userId: string, site: string): Promise<string | null> {
  const sql = await accountDb();
  if (!sql || !sampleTeeTimesOn()) return null;
  const [w] = await sql<(Watch & { phone: string })[]>`
    select w.*, u.phone from watches w join users u on u.id = w.user_id
    where w.user_id = ${userId} and not w.paused order by w.created_at limit 1`;
  if (!w) return null;
  const c = getCourse(w.course_ids[0]);
  const date = watchDates(w)[0];
  if (!c || !date) return null;
  const taken = new Set((await openTimes(c, date, 1, 0, 24 * 60)).map((t) => t.start.slice(11, 16)));
  const gap = c.holes < 18 ? 10 : 9;
  const start = date === todayIn(TZ) ? Math.max(watchFrom(w), nowMinuteIn(TZ) + 30) : watchFrom(w);
  const hhmm = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
  let m = start;
  while (m < watchTo(w) && taken.has(hhmm(m))) m += gap;
  if (m >= watchTo(w)) m = start;
  const slug = newSlug(8);
  await sql`
    insert into watch_slots (slug, watch_id, course_id, tee_date, tee_time, texted) values (${slug}, ${w.id}, ${c.id}, ${date}, ${hhmm(m)}, true)
    on conflict (watch_id, course_id, tee_date, tee_time) do update set texted = true, slug = excluded.slug`;
  const [texted] = await textOpenings(w.phone, w, [{ slug, course: c, date, time: hhmm(m), spots: w.players }], site);
  return texted;
}

export async function slotBySlug(slug: string): Promise<{ course_id: string; tee_date: Date | string; players: number } | null> {
  const sql = await accountDb();
  if (!sql || !/^[A-Za-z0-9]{8}$/.test(slug)) return null;
  const [s] = await sql<{ course_id: string; tee_date: Date | string; players: number }[]>`
    select s.course_id, s.tee_date, w.players from watch_slots s join watches w on w.id = s.watch_id where s.slug = ${slug}`;
  return s ?? null;
}

// ---------- My alerts page ----------

export async function alertsFor(userId: string): Promise<{ texts: SaturdayText[]; watches: Watch[] }> {
  const sql = await accountDb();
  if (!sql) return { texts: [], watches: [] };
  const texts = await sql<SaturdayText[]>`select * from saturday_texts where user_id = ${userId} order by play_day`;
  const watches = await sql<Watch[]>`select * from watches where user_id = ${userId} order by created_at`;
  return { texts, watches };
}

export async function setPaused(kind: "text" | "watch", id: string, userId: string, paused: boolean) {
  const sql = await accountDb();
  if (!sql) return;
  if (kind === "text") await sql`update saturday_texts set paused = ${paused} where id = ${id} and user_id = ${userId}`;
  else await sql`update watches set paused = ${paused} where id = ${id} and user_id = ${userId}`;
}

export async function removeAlert(kind: "text" | "watch", id: string, userId: string) {
  const sql = await accountDb();
  if (!sql) return;
  if (kind === "text") await sql`delete from saturday_texts where id = ${id} and user_id = ${userId}`;
  else await sql`delete from watches where id = ${id} and user_id = ${userId}`;
}

export function siteUrl(req?: Request): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (req) return new URL(req.url).origin;
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return prod ? `https://${prod}` : "http://localhost:3000";
}

// ---------- Editing ----------

// Changes an opening alert. What's open right now is recorded again, so only times
// that open after the edit are texted.
export async function updateWatch(userId: string, id: string, w: WatchInput): Promise<Watch | null> {
  const sql = await accountDb();
  if (!sql) return null;
  const [watch] = await sql<Watch[]>`
    update watches set course_ids = ${w.courseIds}, play_days = ${w.days}, hour_from = ${Math.floor(w.from / 60)}, hour_to = ${Math.ceil(w.to / 60)},
      min_from = ${w.from}, min_to = ${w.to}, players = ${w.players}, paused = false
    where id = ${id} and user_id = ${userId} returning *`;
  if (!watch) return null;
  await sql`delete from watch_slots where watch_id = ${id}`;
  await recordOpenings(watch, false);
  return watch;
}

// Changes weekly picks: the search, and maybe the day. One per day, so moving it onto
// a day that already has one is refused.
export async function updateSaturdayText(userId: string, id: string, query: string, playDay: number): Promise<SaturdayText | "taken" | null> {
  const sql = await accountDb();
  if (!sql) return null;
  const [other] = await sql`select id from saturday_texts where user_id = ${userId} and play_day = ${playDay} and id <> ${id}`;
  if (other) return "taken";
  const [t] = await sql<SaturdayText[]>`
    update saturday_texts set query = ${query}, play_day = ${playDay}, paused = false
    where id = ${id} and user_id = ${userId} returning *`;
  return t ?? null;
}
