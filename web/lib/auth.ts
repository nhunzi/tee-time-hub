// Accounts with no passwords: the phone number is the account. Signing in texts a
// 6-digit code; typing it on the site starts a session that lasts a year on that
// device. We keep the number, an optional email, and nothing about browsing.
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db.ts";
import { lastSmsError, sendSms, smsTestMode } from "./sms.ts";

export const SESSION_COOKIE = "tt_session"; // httpOnly: the real login
export const SIGNED_IN_COOKIE = "tt_in"; // readable by the page, only says "show the Alerts link"
const YEAR = 365 * 24 * 60 * 60;

export type User = { id: string; phone: string; email: string | null; created_at: Date };

type Sql = NonNullable<ReturnType<typeof db>>;
let ready: Promise<unknown> | null = null;

// All account tables, created on first use like book_taps. Same SQL as
// pipeline/sql/accounts.sql, for reading or running by hand.
export function accountTables(sql: Sql) {
  ready ??= sql
    .begin(async (t) => {
      await t`create table if not exists users (
        id text primary key,
        phone text unique not null,
        email text,
        created_at timestamptz not null default now(),
        last_seen timestamptz not null default now()
      )`;
      await t`create table if not exists login_codes (
        phone text primary key,
        code_hash text not null,
        sent_at timestamptz not null default now(),
        tries smallint not null default 0,
        sends_today smallint not null default 1,
        sends_day date not null default current_date
      )`;
      await t`create table if not exists sessions (
        token_hash text primary key,
        user_id text not null references users(id) on delete cascade,
        created_at timestamptz not null default now(),
        expires_at timestamptz not null
      )`;
      await t`create table if not exists saturday_texts (
        id text primary key,
        user_id text not null references users(id) on delete cascade,
        play_day smallint not null,
        query text not null,
        slug text unique not null,
        paused boolean not null default false,
        last_sent date,
        created_at timestamptz not null default now(),
        unique (user_id, play_day)
      )`;
      await t`create table if not exists watches (
        id text primary key,
        user_id text not null references users(id) on delete cascade,
        course_ids text[] not null,
        play_days smallint[] not null,
        hour_from smallint not null,
        hour_to smallint not null,
        players smallint not null,
        paused boolean not null default false,
        created_at timestamptz not null default now()
      )`;
      // Exact times (minutes after midnight), so an alert can be 8:00-8:30am. The hour
      // columns stay filled (rounded out) for older code and rows.
      await t`alter table watches add column if not exists min_from smallint`;
      await t`alter table watches add column if not exists min_to smallint`;
      await t`create table if not exists watch_slots (
        slug text primary key,
        watch_id text not null references watches(id) on delete cascade,
        course_id text not null,
        tee_date date not null,
        tee_time text not null,
        seen_at timestamptz not null default now(),
        texted boolean not null default false,
        unique (watch_id, course_id, tee_date, tee_time)
      )`;
    })
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

export async function accountDb(): Promise<Sql | null> {
  const sql = db();
  if (!sql) return null;
  await accountTables(sql);
  return sql;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const SLUG = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newSlug = (n = 7) => Array.from({ length: n }, () => SLUG[randomInt(SLUG.length)]).join("");

// Step 1: text a code. Limits: one every 30 seconds, five a day per number.
export async function startLogin(phone: string): Promise<{ ok: true; testCode?: string } | { error: string }> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const sql = await accountDb();
  if (!sql) {
    console.log("login code (no database):", code);
    await sendSms(phone, `518 Tee Times code: ${code}`);
    return { ok: true };
  }
  const [old] = await sql<{ sent_at: Date; sends_today: number; sends_day: Date }[]>`select * from login_codes where phone = ${phone}`;
  const today = new Date().toISOString().slice(0, 10);
  const sameDay = old && new Date(old.sends_day).toISOString().slice(0, 10) === today;
  if (old && Date.now() - new Date(old.sent_at).getTime() < 30_000) return { error: "We just sent a code. Wait 30 seconds to send another." };
  if (sameDay && old.sends_today >= 5) return { error: "Too many codes for this number today. Try tomorrow." };
  await sql`
    insert into login_codes (phone, code_hash) values (${phone}, ${hash(`${phone}:${code}`)})
    on conflict (phone) do update set code_hash = excluded.code_hash, sent_at = now(), tries = 0,
      sends_today = case when login_codes.sends_day = current_date then login_codes.sends_today + 1 else 1 end,
      sends_day = current_date`;
  const sent = await sendSms(phone, `518 Tee Times code: ${code}`);
  if (!sent && process.env.TWILIO_ACCOUNT_SID) {
    const detail = process.env.VERCEL_ENV !== "production" && lastSmsError ? ` (${lastSmsError})` : "";
    return { error: `Couldn't text that number. Check it and try again.${detail}` };
  }
  return smsTestMode() ? { ok: true, testCode: code } : { ok: true };
}

// Step 2: check the code, make the account if it's new, start a session.
export async function verifyLogin(phone: string, code: string): Promise<{ user: User; isNew: boolean } | { error: string }> {
  const sql = await accountDb();
  if (!sql) return { error: "Sign-in needs the database (it works on the preview site)." };
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code." };
  const [c] = await sql<{ code_hash: string; sent_at: Date; tries: number }[]>`select * from login_codes where phone = ${phone}`;
  if (!c || c.tries >= 5 || Date.now() - new Date(c.sent_at).getTime() > 15 * 60_000) return { error: "That code expired. Send a new one." };
  if (hash(`${phone}:${code}`) !== c.code_hash) {
    await sql`update login_codes set tries = tries + 1 where phone = ${phone}`;
    return { error: "That code doesn't match." };
  }
  await sql`delete from login_codes where phone = ${phone}`;
  const [found] = await sql<User[]>`select * from users where phone = ${phone}`;
  const user = found ?? (await sql<User[]>`insert into users (id, phone) values (${randomUUID()}, ${phone}) returning *`)[0];
  if (!found) {
    // Carriers require this first message: who we are, how often, how to stop.
    await sendSms(phone, "518 Tee Times: you're signed up for golf texts. Msg frequency varies by the alerts you set. Msg & data rates may apply. Reply HELP for help, STOP to end.");
  }
  const token = randomBytes(32).toString("base64url");
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${hash(token)}, ${user.id}, now() + interval '1 year')`;
  const jar = await cookies();
  const opts = { path: "/", maxAge: YEAR, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };
  jar.set(SESSION_COOKIE, token, { ...opts, httpOnly: true });
  jar.set(SIGNED_IN_COOKIE, "1", opts);
  return { user, isNew: !found };
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const sql = await accountDb();
  if (!sql) return null;
  const [u] = await sql<User[]>`
    select u.* from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${hash(token)} and s.expires_at > now()`;
  return u ?? null;
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const sql = await accountDb();
  if (token && sql) await sql`delete from sessions where token_hash = ${hash(token)}`;
  jar.delete(SESSION_COOKIE);
  jar.delete(SIGNED_IN_COOKIE);
}

// "Delete my number", and a STOP reply: removes the user and, by cascade, every alert and session.
export async function deleteUserByPhone(phone: string): Promise<boolean> {
  const sql = await accountDb();
  if (!sql) return false;
  const rows = await sql`delete from users where phone = ${phone} returning id`;
  await sql`delete from login_codes where phone = ${phone}`;
  return rows.length > 0;
}
