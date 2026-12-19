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
import { HourlyRow, SkyIcon, hourLabel } from "@/components/WeatherParts";
import RoundPanel from "@/components/RoundPanel";
import DayHoursToggle from "@/components/DayHoursToggle";
import { inWindows } from "@/lib/dates";
import { difficulty, LEVELS } from "@/lib/difficulty";
import ScrollCurrent from "@/components/ScrollCurrent";
import { clockIn, sunTimes } from "@/lib/sun";
import { amountText } from "@/lib/weather";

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
  const { results, weatherLoaded, openCount, days, strip } = await search(f);
  // Like a poker lobby: courses you can book at your time are ranked; full ones and closed ones
  // are listed apart below, so they're easy to find but never take a spot in the ranking.
  const isFull = (r: Result) => r.open && r.times != null && r.times.length === 0;
  const full = results.filter(isFull);
  const open = results.filter((r) => r.open && !isFull(r));
  const ranked = f.full ? full : open;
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
  // The weather in your hours near your start: the selected day tab shows its range.
  const inW = strip.filter((h) => inWindows(h.hour, f.range));
  const yourHours = inW.length ? inW : strip;
  // Forecast rain or snow over your hours: "0.3 in of rain, 8am–noon".
  const yourAmt = amountText(yourHours);
  const yourAmount = yourAmt && yourHours.length ? `${yourAmt[0].toUpperCase()}${yourAmt.slice(1)}, ${hourLabel(yourHours[0].hour)}–${hourLabel(yourHours[yourHours.length - 1].hour + 1)}` : null;
  const yourRange = yourHours.length
    ? { lo: Math.min(...yourHours.map((h) => h.temp)), hi: Math.max(...yourHours.map((h) => h.temp)) }
    : null;
  return (
    <>
      <HidePast timeZone={f.region.timeZone} />
      <ScrollHours />
      <div className="rgrid">
      {/* Desktop: the search, editable in place, and the day's weather hour by hour. */}
      <aside className="rside">
        <section className="panel">
          <h2>Your round</h2>
          <RoundPanel
            query={query}
            origins={f.region.origins.map((o) => ({ key: o.key, label: o.label }))}
            origin={f.origin?.key ?? null}
            range={f.range}
            players={f.players}
            holes={f.holes}
            maxPrice={f.maxPrice}
            maxDrive={f.maxDrive}
          />
        </section>
        {strip.length >= 3 && (
          <section className="panel">
            <h2>Weather <span>near {f.origin?.label ?? f.region.label}</span></h2>
            {yourAmount && <p className="wx-amt">{yourAmount}</p>}
            <ul className="vhours">
              {strip.map((h) => (
                <Fragment key={h.hour}>
                  <li className={inWindows(h.hour, f.range) ? "in" : ""}>
                    <span>{hourLabel(h.hour)}</span>
                    <SkyIcon sky={h.sky} rain={h.rain} size={18} night={sun ? h.hour < sunHour(sun.sunrise, f.region.timeZone) || h.hour > sunHour(sun.sunset, f.region.timeZone) : false} />
                    <b>{h.temp}°</b>
                    <small>{h.rain >= 20 ? `${h.rain}% rain` : h.wind >= 13 ? `${h.wind} mph` : ""}</small>
                  </li>
                  {sun && h.hour === sunHour(sun.sunset, f.region.timeZone) && (
                    <li className="vsun"><span>Sunset {clockIn(sun.sunset, f.region.timeZone)}</span><i /></li>
                  )}
                </Fragment>
              ))}
            </ul>
          </section>
        )}
      </aside>
      <div className="rmain">
      {/* Phone: the search in one line, with a clear button to change it. */}
      <div className="sum">
        <div>
          <span>
            <b>{w.label}</b> · {f.players} player{f.players > 1 ? "s" : ""}{f.origin && ` · ${f.origin.label}`}
            {f.maxPrice ? ` · under $${f.maxPrice}` : ""}
            {f.holes ? ` · ${f.holes} holes` : ""}
            {f.maxDrive ? ` · within ${f.maxDrive} min` : ""}
            {f.level === "easy" ? " · beginner-friendly" : f.level === "hard" ? " · challenging" : ""}
            {f.dry ? " · dry" : ""}
          </span>
        </div>
        <Link href={`/?${query}`} className="sum-change">Change</Link>
      </div>

      {/* Switch day or time without going back. */}
      <nav className="tabs days" aria-label="Day">
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => (
          <Link key={d} href={`/results?${filtersToQuery(f, { d })}`} aria-current={d === f.date}>
            <span className="day-name">{dayLabel(d, today)}</span>
            {(() => {
              // The day's forecast near your start: the courses are close enough to share it.
              const day = days.find((x) => x.date === d);
              // The selected day shows your hours' range, and a caret: tap it for the hours (phone).
              const range = d === f.date && yourRange && strip.length >= 3 ? yourRange : null;
              return day && day.high != null ? (
                <span className="day-wx">
                  {range ? (
                    <SkyIcon sky={yourHours[Math.floor(yourHours.length / 2)].sky} rain={Math.max(...yourHours.map((h) => h.rain))} size={16} />
                  ) : (
                    <SkyIcon sky={day.sky} rain={day.rain} size={16} />
                  )}{" "}
                  {range ? (range.lo === range.hi ? `${range.hi}°` : `${range.lo}–${range.hi}°`) : `${day.high}°`}
                  {range && <i className="dh-caret" aria-hidden="true" />}
                </span>
              ) : (
                <span className="day-wx" aria-hidden="true">&nbsp;</span>
              );
            })()}
          </Link>
        ))}
      </nav>
      <ScrollCurrent selector='.tabs.days [aria-current="true"]' />
      {strip.length >= 3 && (
        <div className="day-hours" id="day-hours">
          {yourAmount && <p className="wx-amt">{yourAmount}</p>}
          <HourlyRow
            hours={strip}
            windows={f.range}
            night={sun ? (h) => h < sunHour(sun.sunrise, f.region.timeZone) || h > sunHour(sun.sunset, f.region.timeZone) : undefined}
            sunset={sun ? { after: sunHour(sun.sunset, f.region.timeZone), label: clockIn(sun.sunset, f.region.timeZone) } : undefined}
          />
        </div>
      )}
      <DayHoursToggle />
      {next && (
        <p className="passed">
          Tee times for today in those hours have passed.{" "}
          <Link href={`/results?${filtersToQuery(f, { d: next.date, t: `${next.range.from}-${next.range.to}` })}`}>
            {next.date === today ? "Show the rest of today" : `Show ${dayLabel(next.date, today)}`}
          </Link>
        </p>
      )}

      <div className="bar">
        {hasSheets && (
          <nav className="lobby" aria-label="Open or full">
            <Link href={`/results?${filtersToQuery(f, { full: null })}`} aria-current={!f.full} scroll={false}>
              Open times <span>{open.length}</span>
            </Link>
            <Link href={`/results?${filtersToQuery(f, { full: "1" })}`} aria-current={f.full} scroll={false}>
              Full <span>{full.length}</span>
            </Link>
          </nav>
        )}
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
            <p className="sortmenu-how">
              <b>How Recommended works:</b> the price at your time plus your drive, a dollar and a minute counting the same.
              Bad weather moves a course down a little, and so does booking by phone only or a course that may be closed.
              Courses can&apos;t pay to move up.
            </p>
          </div>
        </details>
        <CloseOnOutside />
      </div>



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
          {!f.full && open.length === 0 && full.length > 0 && (
            <p className="empty">
              Every open course is full for your time.{" "}
              <Link href={`/results?${filtersToQuery(f, { full: "1" })}`}>See the full ones</Link> to get a text if one opens.
            </p>
          )}
          {f.full && full.length === 0 && <p className="empty">No course is full at your time.</p>}
          {f.full && full.length > 0 && <p className="lobby-note">
              Booked up at your time.{" "}
              <Link href={`/alerts?new=opening&c=${full.slice(0, 10).map((r) => r.course.id).join(",")}&d=${weekday(f.date)}&from=${f.range.from}&to=${f.range.to}&p=${f.players}`}>
                Watch these tee times
              </Link>
            </p>}
          <ol className="rows">
            {ranked.map((r, i) => (
              <Fragment key={r.course.id}>
                {/* A labelled break where the photos stop, so a plain card isn't read as part of the photo above it. */}
                {key && i === PHOTO_CARDS && <li className="rows-break" aria-hidden="true">More courses</li>}
                <Row r={r} f={f} query={query} photoKey={i < PHOTO_CARDS ? key : null} more={i >= FIRST} area={area} />
              </Fragment>
            ))}
          </ol>
          <ShowMoreRows total={ranked.length} first={FIRST} />
          {!f.full && closed.length > 0 && (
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
      </div>
      </div>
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
      <div className="row-body">
        {/* Every listed course is public, so access is only said when it isn't plain "Public". */}
        <div className="row-meta">{c.city} · {layoutLabel(c)}{c.access.toLowerCase() !== "public" && ` · ${c.access}`}</div>
        <div className="row-facts">
          {r.drive != null && <span>{r.drive} min drive</span>}
          {lv && <span className={`level lv-${lv}`}>{LEVELS[lv].label}</span>}
          {r.open && reason && <span className="row-reason">{reason}</span>}
          {/* The weather line above the list covers the day; a card only speaks up when this course will be wet or windy. */}
          {r.open && r.weather && r.weather.rain >= 30 && r.weather.rain >= area.rain + 15 && <span className="row-wet">{r.weather.rain}%{r.weather.amount.includes("snow") ? "" : " rain"}{r.weather.amount && ` · ${r.weather.amount}`}</span>}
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
            className={`btn${book.kind === "book" && !(r.open && r.times?.length === 0) ? "" : " alt"}`}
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
