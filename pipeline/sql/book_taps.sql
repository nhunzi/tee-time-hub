-- One row per tap on Book, Call or Course site. No personal data: no IP, no
-- user id, no location. Run once in the database (Neon or Supabase SQL editor).

create table if not exists book_taps (
    id bigserial primary key,
    tapped_at timestamptz not null default now(),
    course_id text not null,
    action text not null,          -- book, call, site, walk-on
    page text not null,            -- results, course, map
    play_date date,                -- the day the golfer searched for
    time_window text,              -- morning, midday, afternoon, twilight
    players smallint
);

create index if not exists book_taps_course_time on book_taps (course_id, tapped_at);

-- Taps per course for the last 30 days:
-- select course_id, action, count(*) as taps
-- from book_taps
-- where tapped_at > now() - interval '30 days'
-- group by course_id, action
-- order by taps desc;
