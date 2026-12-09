// Counts taps on Book / Call / Course site. Stores what was tapped and the search,
// never who tapped. Without a database it only logs.
import { getCourse } from "@/lib/courses";
import { db } from "@/lib/db";

const ACTIONS = ["book", "call", "site", "walk-on"];
const PAGES = ["results", "course", "map"];
const WINDOWS = ["morning", "midday", "afternoon", "twilight"];

// Same table as pipeline/sql/book_taps.sql. Created on the first tap, so a new
// database needs no setup. "if not exists" makes it safe to run every cold start.
let tableReady: Promise<unknown> | null = null;
function createTable(sql: NonNullable<ReturnType<typeof db>>) {
  return sql`
    create table if not exists book_taps (
      id bigserial primary key,
      tapped_at timestamptz not null default now(),
      course_id text not null,
      action text not null,
      page text not null,
      play_date date,
      time_window text,
      players smallint
    )`.then(() => sql`create index if not exists book_taps_course_time on book_taps (course_id, tapped_at)`);
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || !getCourse(b.course) || !ACTIONS.includes(b.action) || !PAGES.includes(b.page)) {
    return new Response(null, { status: 400 });
  }
  const tap = {
    course_id: b.course as string,
    action: b.action as string,
    page: b.page as string,
    play_date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? (b.date as string) : null,
    time_window: WINDOWS.includes(b.window) ? (b.window as string) : null,
    players: Number.isInteger(b.players) && b.players >= 1 && b.players <= 4 ? (b.players as number) : null,
  };
  const sql = db();
  if (!sql) {
    console.log("tap", JSON.stringify(tap));
    return new Response(null, { status: 204 });
  }
  try {
    tableReady ??= createTable(sql);
    await tableReady;
    await sql`insert into book_taps ${sql(tap)}`;
  } catch (e) {
    tableReady = null;
    console.error("tap insert failed:", (e as Error).message);
  }
  return new Response(null, { status: 204 });
}
