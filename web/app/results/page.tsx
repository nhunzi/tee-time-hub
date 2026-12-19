import { Fragment } from "react";
import HidePast from "@/components/HidePast";
import ScrollHours from "@/components/ScrollHours";
import Link from "next/link";
import { googleKey } from "@/lib/env";
import TrackedLink from "@/components/TrackedLink";
import { bookAction, layoutLabel, offSeasonAction, opensText, cartText, minuteLabel } from "@/lib/courses";
import { addDays, autoWhen, dayLabel, hourIn, rangeLabel, todayIn, weekday } from "@/lib/dates";
import { filtersToQuery, readFilters, search, START_COOKIE, type Filters, type Result, type Sort } from "@/lib/search";
import { sampleTeeTimesOn } from "@/lib/sampleTeeTimes";
import CloseOnOutside from "@/components/CloseOnOutside";
import ShowMoreRows from "@/components/ShowMoreRows";
import AlertSignup from "@/components/AlertSignup";
import { DAYS, sendDay } from "@/lib/alerts";
import TimeChips, { chipsThatFit } from "@/components/TimeChips";
import StartPicker from "@/components/StartPicker";
import { cookies } from "next/headers";
import CoursePhoto from "@/components/CoursePhoto";
import { HourlyRow, SkyIcon, tempColor } from "@/components/WeatherParts";
import { inWindows } from "@/lib/dates";
import { difficulty, LEVELS } from "@/lib/difficulty";
import ScrollCurrent from "@/components/ScrollCurrent";
import { clockIn, sunTimes } from "@/lib/sun";

// Local hour (0-23) of a moment, for drawing the moon after sunset.
const sunHour = (d: Date, timeZone: string) => Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone }).format(d));

const FIRST = 10; // courses shown before "Show more"
// Google charges per photo (about 2.4 cents a card), so only the top cards get one.
const PHOTO_CARDS = 5;

export const metadata = { title: "Courses · 518 Tee Times" };

// Sort menu. Four plain orders; difficulty and dry weather are filters, and the time
// window already picks morning or evening. `times` = only offered when tee sheets show.
const SORTS: { group: string; items: { key: Sort; label: string; hint: string; times?: boolean }[] }[] = [
  {
    group: "",
    items: [
      { key: "recommended", label: "Recommended", hint: "Price plus drive time, with weather as the tiebreak" },
      { key: "price", label: "Lowest price", hint: "Cheapest price at your time" },
      { key: "distance", label: "Shortest drive", hint: "Closest to you first" },
      { key: "earliest", label: "Earliest tee time", hint: "First open time for your group", times: true },
    ],
  },
];
const SORT_LABEL = Object.fromEntries(SORTS.flatMap((g) => g.items.map((i) => [i.key, i.label]))) as Record<Sort, string>;

export default async function Results({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const f = readFilters(params, (await cookies()).get(START_COOKIE)?.value);
  const { results, weatherLoaded, openCount, strip } = await search(f);
  // Like a poker lobby: courses you can book at your time are ranked; full ones and closed ones
  // are listed apart below, so they're easy to find but never take a spot in the ranking.
  const isFull = (r: Result) => r.open && r.times != null && r.times.length === 0;
  const bookable = results.filter((r) => r.open && !isFull(r));
  const full = results.filter(isFull);
  const closed = results.filter((r) => !r.open);
  const today = todayIn(f.region.timeZone);
  const w = rangeLabel(f.range);
  const query = filtersToQuery(f);
  const hasSheets = sampleTeeTimesOn();
  const key = googleKey();
  const place = f.origin ?? f.region.centre;
  const sun = sunTimes(f.date, place.lat, place.lng);
  // Searching today for a time that's already over (e.g. "Morning" at 10am): say so and offer what's next.
  const hour = hourIn(f.region.timeZone);
  const passed = f.date === today && hour >= f.range.to - 0.25;
  const next = passed ? autoWhen(today, hour) : null;

  const area = typicalWeather(results);
  return (
    <>
      <HidePast timeZone={f.region.timeZone} />
      <ScrollHours />
      {/* The whole search as one tappable bar: tap to change anything. */}
      <Link href={`/?${query}`} className="searchbar">
        <span className="searchbar-text">
          <b>{dayLabel(f.date, today)} · {w.label}</b>
          <span>
            {f.players} player{f.players > 1 ? "s" : ""}{f.origin && ` · from ${f.origin.label}`}
            {f.maxPrice ? ` · under $${f.maxPrice}` : ""}
            {f.holes ? ` · ${f.holes} holes` : ""}
            {f.maxDrive ? ` · within ${f.maxDrive} min` : ""}
            {f.level === "easy" ? " · beginner-friendly" : f.level === "hard" ? " · challenging" : ""}
            {f.dry ? " · dry" : ""}
            {f.avail ? " · times open" : ""}
          </span>
        </span>
        <span className="searchbar-edit">Edit</span>
      </Link>

      {/* Switch day or time without going back. */}
      <nav className="tabs days" aria-label="Day">
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => (
          <Link key={d} href={`/results?${filtersToQuery(f, { d })}`} aria-current={d === f.date}>
            {dayLabel(d, today)}
          </Link>
        ))}
      </nav>
      <ScrollCurrent selector='.tabs.days [aria-current="true"]' />
      {next && (
        <p className="passed">
          Tee times for today in those hours have passed.{" "}
          <Link href={`/results?${filtersToQuery(f, { d: next.date, t: `${next.range.from}-${next.range.to}` })}`}>
            {next.date === today ? "Show the rest of today" : `Show ${dayLabel(next.date, today)}`}
          </Link>
        </p>
      )}

      <div className="bar">
        <details className="sortmenu" data-dismiss>
          <summary>
            <span className="sortmenu-k">Sort</span> <b>{SORT_LABEL[f.sort]}</b>
            <i className="chev" aria-hidden="true" />
          </summary>
          <div className="sortmenu-list">
            {SORTS.map((g) => {
              const items = g.items.filter((i) => !i.times || hasSheets);
              if (!items.length) return null;
              return (
                <div key={g.group || "top"}>
                  {g.group && <p className="sortmenu-group">{g.group}</p>}
                  {items.map((i) => (
                    <Link key={i.key} href={`/results?${filtersToQuery(f, { sort: i.key === "recommended" ? null : i.key })}`} aria-current={f.sort === i.key}>
                      <b>{i.label}</b>
                      <small>{i.hint}</small>
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </details>
        <details className="howsort" data-dismiss>
          <summary>How we sort</summary>
          <div className="howsort-pop">
            <p>
              <b>Recommended</b> adds the price at your time to your drive: a dollar and a minute count the same.
              Bad weather moves a course down a little, and so does booking by phone only or a course that may be closed.
            </p>
            <p>Courses can&apos;t pay to move up.</p>
          </div>
        </details>
        <CloseOnOutside />
      </div>
      {full.length > 0 && bookable.length > 0 && (
        <p className="full-line">
          <span className="full-k">Full at your time</span>{" "}
          {full.slice(0, 3).map((r) => shortName(r.course.name)).join(", ")}
          {full.length > 3 && ` +${full.length - 3}`} · <a href="#full">See them</a>
        </p>
      )}

      {strip.length >= 3 && (() => {
        const inW = strip.filter((h) => inWindows(h.hour, f.range));
        const hs = inW.length ? inW : strip;
        const lo = Math.min(...hs.map((h) => h.temp)), hi = Math.max(...hs.map((h) => h.temp));
        const fLo = Math.min(...hs.map((h) => h.feels)), fHi = Math.max(...hs.map((h) => h.feels));
        const feelsDiff = Math.abs(fLo - lo) >= 3 || Math.abs(fHi - hi) >= 3;
        const rain = Math.max(...hs.map((h) => h.rain)), wind = Math.max(...hs.map((h) => h.wind));
        const sky = hs[Math.floor(hs.length / 2)].sky;
        return (
          <details className="wx" style={{ borderLeftColor: tempColor(Math.round((lo + hi) / 2)) }}>
            <summary>
              <SkyIcon sky={sky} />
              <span className="wx-line">
                <b>{lo === hi ? `${hi}°` : `${lo}–${hi}°`}</b>
                {/* Feels-like range, beside the thermometer range, when wind chill or heat changes it. */}
                {feelsDiff && <span className="wx-feels">feels {fLo === fHi ? `${fHi}°` : `${fLo}–${fHi}°`}</span>}
                {/* One tag: rain if likely, else wind if strong, else dry. The hourly row has the rest. */}
                {rain >= 20 ? (
                  <span className="wx-wet">{rain}% rain</span>
                ) : wind >= 13 ? (
                  <span className="wx-windy">Wind {wind} mph</span>
                ) : (
                  <span className="wx-dry">Dry</span>
                )}
                              </span>
              <span className="wx-more">Hourly</span>
            </summary>
            <HourlyRow
              hours={strip}
              windows={f.range}
              night={sun ? (h) => h < sunHour(sun.sunrise, f.region.timeZone) || h > sunHour(sun.sunset, f.region.timeZone) : undefined}
            />
            <p className="wx-place">Near {f.origin?.label ?? f.region.label}{sun && <> · Sunset {clockIn(sun.sunset, f.region.timeZone)} · last light {clockIn(sun.lastLight, f.region.timeZone)}</>}</p>
          </details>
        );
      })()}


      {results.length > 0 && openCount === 0 && (
        <div className="notice">
          Courses here are closed for the season on this date. Most open in April. Call ahead for season passes and gift cards.
        </div>
      )}

      {!f.origin && (
        <p className="start-line">
          <StartPicker towns={f.region.origins} label="Add drive times" />
        </p>
      )}
      {results.length === 0 ? (
        <p className="empty">No courses match. Try a longer drive or a higher price.</p>
      ) : (
        <>
          {bookable.length === 0 && full.length > 0 && (
            <p className="empty">Every open course is full for your time. Try another time or day, or get a text if one opens.</p>
          )}
          <ol className="rows">
            {bookable.map((r, i) => (
              <Fragment key={r.course.id}>
                {/* A labelled break where the photos stop, so a plain card isn't read as part of the photo above it. */}
                {key && i === PHOTO_CARDS && <li className="rows-break" aria-hidden="true">More courses</li>}
                <Row r={r} f={f} query={query} photoKey={i < PHOTO_CARDS ? key : null} more={i >= FIRST} area={area} />
              </Fragment>
            ))}
          </ol>
          <ShowMoreRows total={bookable.length} first={FIRST} />
          {full.length > 0 && (
            <section className="lite" id="full">
              <h2 className="lite-h">Full at your time <span>{full.length}</span></h2>
              <ol className="lite-rows">
                {full.map((r) => <LiteRow key={r.course.id} r={r} f={f} query={query} />)}
              </ol>
            </section>
          )}
          {closed.length > 0 && (
            <section className="lite" id="closed">
              <h2 className="lite-h">Closed for the season <span>{closed.length}</span></h2>
              <ol className="lite-rows">
                {closed.map((r) => <LiteRow key={r.course.id} r={r} f={f} query={query} />)}
              </ol>
            </section>
          )}
          <AlertSignup
            day={weekday(f.date)}
            dayName={DAYS[weekday(f.date)]}
            sendName={sendDay(weekday(f.date))}
            query={query}
            offSeason={openCount === 0}
          />
        </>
      )}

      <p className="small muted" style={{ marginTop: 14 }}>
        {results.length} public courses. Drive times follow real roads at typical speeds, without live traffic. Rates come from each course&apos;s own website, with the date we checked.
        {!weatherLoaded && openCount > 0 && ` No forecast for ${w.label.toLowerCase()} ${dayLabel(f.date, today).toLowerCase()}: the time may have passed, or it's beyond the 7-day forecast.`}
      </p>
    </>
  );
}

// "Saratoga Spa State Park (Championship + Par 29)" -> "Saratoga Spa State Park"; "Van Patten Golf Club" -> "Van Patten".
function shortName(name: string) {
  return name.replace(/\s*\(.*\)$/, "").replace(/\s+(Golf Club|Golf Course|Country Club|Golf & CC|Golf Links)$/i, "");
}

// A compact row for courses you can't book at your time: no photo, no tee times.
function LiteRow({ r, f, query }: { r: Result; f: Filters; query: string }) {
  const c = r.course;
  const p = r.price;
  const off = !r.open ? offSeasonAction(c) : null;
  return (
    <li className="lite-row">
      <div className="lite-main">
        <Link className="lite-name" href={`/course/${c.id}?${query}`}>{c.name}</Link>
        <div className="lite-meta">
          {c.city}{r.drive != null && ` · ${r.drive} min`}{p.amount != null && ` · $${p.amount}`}
          {!r.open && ` · ${opensText(c)}`}
        </div>
      </div>
      {r.open ? (
        <Link className="lite-act" href={`/course/${c.id}?${query}#watch`}>Text me if one opens</Link>
      ) : off?.href ? (
        <TrackedLink className="lite-act" href={off.href} newTab={off.kind !== "call"} tap={{ course: c.id, action: off.kind, page: "results", date: f.date, window: f.window, players: f.players }}>
          {off.label}
        </TrackedLink>
      ) : null}
    </li>
  );
}

// Typical rain and wind across the results. A card only mentions weather when its course is clearly worse
// than that, since the weather bar above the list already covers the day.
function typicalWeather(results: Result[]) {
  const mid = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : 0);
  const w = results.map((r) => r.weather).filter((x): x is NonNullable<Result["weather"]> => x != null);
  return { rain: mid(w.map((x) => x.rain)), wind: mid(w.map((x) => x.wind)) };
}

// The top five courses get a Google photo; the rest are text only. No Google rating on cards
// (it's the costliest field); ratings and reviews live on the course page.
function Row({ r, f, query, photoKey, more, area }: { r: Result; f: Filters; query: string; photoKey: string | null; more: boolean; area: { rain: number; wind: number } }) {
  const c = r.course;
  const book = r.open ? bookAction(c) : offSeasonAction(c);
  const p = r.price;
  const players = f.players;
  // "Average" says nothing on a card, so only easier or harder courses are marked.
  const level = difficulty(c)?.level;
  const lv = level === "average" ? null : level;
  // The reason line skips what the card already shows: the twilight rate (under the price) and the weather (beside the drive).
  const reason = r.reason
    ?.split(" · ")
    .filter((part) => !/twilight rate|rain|wind|calm|dry/i.test(part))
    .join(" · ");
  return (
    <li className={`row${r.open ? "" : " closed"}${more ? " row-more" : ""}${photoKey && c.placeId ? "" : " no-photo"}`}>
      {photoKey && c.placeId && <CoursePhoto apiKey={photoKey} placeId={c.placeId} name={c.name} href={`/course/${c.id}?${query}`} />}
      {/* The name gets the full width, so it rarely wraps. */}
      <div className="row-head">
        <Link className="row-name" href={`/course/${c.id}?${query}`}>{c.name}</Link>
      </div>
      <div>
        {/* Every listed course is public, so access is only said when it isn't plain "Public". */}
        <div className="row-meta">{c.city} · {layoutLabel(c)}{c.access.toLowerCase() !== "public" && ` · ${c.access}`}</div>
        <div className="row-facts">
          {r.drive != null && <span>{r.drive} min drive</span>}
          {lv && <span className={`level lv-${lv}`}>{LEVELS[lv].label}</span>}
          {r.open && reason && <span className="row-reason">{reason}</span>}
          {/* The weather line above the list covers the day; a card only speaks up when this course will be wet or windy. */}
          {r.open && r.weather && r.weather.rain >= 30 && r.weather.rain >= area.rain + 15 && <span className="row-wet">{r.weather.rain}% rain</span>}
          {r.open && r.weather && r.weather.wind >= 13 && r.weather.wind >= area.wind + 5 && <span className="row-windy">Wind {r.weather.wind} mph</span>}
        </div>
        {!r.open && <div className="row-closed">Closed for the season · {opensText(c)}</div>}
      </div>
      <div className="row-side">
        {p.amount != null ? (
          <>
            {/* Every card: the price at your time, then the cart line, then a price change inside your hours. */}
            <div className="price">${p.amount}</div>
            <div className="price-note">{cartText(p.cart)}</div>
            {p.later && <div className="price-twi">${p.later.amount} from {minuteLabel(p.later.from)}</div>}
          </>
        ) : (
          <div className="price-note">Rates not posted</div>
        )}
      </div>
      {/* Bottom line across the card: tee times on the left, Book on the right. */}
      <div className="row-foot">
        {r.times ? <TimeChips times={r.times} hours={r.hours} show={chipsThatFit(r.times, 3, 15)} href={`/course/${c.id}?${query}#times`} watchHref={`/course/${c.id}?${query}#watch`} /> : <span className="row-foot-note">{r.open && book.kind === "call" ? "Tee times by phone" : ""}</span>}
        {book.href ? (
          <TrackedLink
            className={`btn${book.kind === "book" ? "" : " alt"}`}
            href={book.href}
            newTab={book.kind !== "call"}
            tap={{ course: c.id, action: book.kind, page: "results", date: f.date, window: f.window, players }}
          >
            {book.label}
          </TrackedLink>
        ) : (
          <span className="btn none">{book.label}</span>
        )}
      </div>
    </li>
  );
}
