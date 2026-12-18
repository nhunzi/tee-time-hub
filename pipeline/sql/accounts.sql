-- Accounts and alerts. The app creates these on first use (web/lib/auth.ts);
-- this file is the same SQL for reading or running by hand in Neon.
-- The phone number is the account. No names, passwords or browsing history.

create table if not exists users (
    id text primary key,
    phone text unique not null,      -- +1XXXXXXXXXX
    email text,                      -- optional, unused for now
    created_at timestamptz not null default now(),
    last_seen timestamptz not null default now()
);

-- The 6-digit sign-in code, hashed. Deleted once used.
create table if not exists login_codes (
    phone text primary key,
    code_hash text not null,
    sent_at timestamptz not null default now(),
    tries smallint not null default 0,
    sends_today smallint not null default 1,
    sends_day date not null default current_date
);

create table if not exists sessions (
    token_hash text primary key,
    user_id text not null references users(id) on delete cascade,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null
);

-- "Your Saturday text": one per user per day of the week.
create table if not exists saturday_texts (
    id text primary key,
    user_id text not null references users(id) on delete cascade,
    play_day smallint not null,      -- 0 = Sunday ... 6 = Saturday
    query text not null,             -- the saved search, without a date
    slug text unique not null,       -- short link in the text: /p/<slug>
    paused boolean not null default false,
    last_sent date,
    created_at timestamptz not null default now(),
    unique (user_id, play_day)
);

-- Tee time alerts ("Watch").
create table if not exists watches (
    id text primary key,
    user_id text not null references users(id) on delete cascade,
    course_ids text[] not null,
    play_days smallint[] not null,
    hour_from smallint not null,
    hour_to smallint not null,
    players smallint not null,
    paused boolean not null default false,
    created_at timestamptz not null default now()
);

-- Every open time a watch has seen; texted = we sent an alert for it.
create table if not exists watch_slots (
    slug text primary key,           -- short link in the alert: /o/<slug>
    watch_id text not null references watches(id) on delete cascade,
    course_id text not null,
    tee_date date not null,
    tee_time text not null,          -- "08:10"
    seen_at timestamptz not null default now(),
    texted boolean not null default false,
    unique (watch_id, course_id, tee_date, tee_time)
);

-- Golfers with alerts on:
-- select count(*) as golfers from users;

-- Most-watched courses:
-- select unnest(course_ids) as course_id, count(*) as watches
-- from watches
-- where not paused
-- group by 1
-- order by watches desc;
