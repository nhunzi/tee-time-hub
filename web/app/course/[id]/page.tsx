import HidePast from "@/components/HidePast";
import WatchButton from "@/components/WatchButton";
import RememberCourse from "@/components/RememberCourse";
import BookBarReveal from "@/components/BookBarReveal";
import ScrollHours from "@/components/ScrollHours";
import Link from "next/link";
import JumpNav from "@/components/JumpNav";
import Scorecard from "@/components/Scorecard";
import { difficulty, LEVELS } from "@/lib/difficulty";
import { notFound } from "next/navigation";
import CoursePlace from "@/components/CoursePlace";
import RadarToggle from "@/components/RadarToggle";
import { hourLabel, verdict } from "@/components/WeatherParts";
import WeekWeather, { type WeekDay } from "@/components/WeekWeather";
import { radarFrames } from "@/lib/radar";
import { googleKey } from "@/lib/env";
import TrackedLink from "@/components/TrackedLink";
import { bookAction, cartText, coursesIn, directionsUrl, getCourse, layoutLabel, minuteLabel, offSeasonAction, opensText, priceFor } from "@/lib/courses";
import { addDays, dayLabel, monthsOf, todayIn, weekday } from "@/lib/dates";
import TimeRangeNav from "@/components/TimeRangeNav";
import { nowMinuteIn, openForSamples, sampleSheet, sampleTeeTimesOn, withSamplePrice } from "@/lib/sampleTeeTimes";
import { clock, weatherClass } from "@/components/TimeChips";
import { clockIn, sunTimes } from "@/lib/sun";
import { getRegion, milesBetween } from "@/lib/regions";
import { driveMinutes } from "@/lib/drive";
import StartPicker from "@/components/StartPicker";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/auth";
import { alertsFor, minuteText, SHORT_DAYS, watchFrom, watchTo } from "@/lib/alerts";
import { courseName } from "@/lib/courseName";
import { filtersToQuery, readFilters, START_COOKIE } from "@/lib/search";
import { amountShort, getForecast } from "@/lib/weather";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props) {
  const c = getCourse((await params).id);
  return { title: c ? `${c.name} · 518 Tee Times` : "Course not found" };
}

// Course page, top to bottom: who/where and Book, then tee times, weather, the
// course itself (rates, facts, map), and Google reviews. Each block is one panel.
// "Saratoga Spa State Park (Championship + Par 29)" -> "Saratoga Spa State Park", "Van Patten Golf Club" -> "Van Patten".
const chipName = courseName;

export default async function CoursePage({ params, searchParams }: Props) {
  const found = getCourse((await params).id);
  if (!found) notFound();
  const c = withSamplePrice(found);
  const f = readFilters({ ...(await searchParams), r: c.region }, (await cookies()).get(START_COOKIE)?.value);
  const region = getRegion(c.region);
  const lv = difficulty(c)?.level;
  const today = todayIn(region.timeZone);
  // Weather and radar load at the same time, not one after the other.
  const radarKey = googleKey();
  const [forecast, radar] = await Promise.all([getForecast(c.lat, c.lng), radarKey ? radarFrames(region.timeZone) : Promise.resolve([])]);
  const dayHours = forecast?.hours.filter((h) => h.date === f.date) ?? [];
  const hours = dayHours.filter((h) => h.hour >= 6 && h.hour <= 19);
  const open = openForSamples(c, f.date);
  const samples = sampleTeeTimesOn();
  const hasSheet = samples && c.bookingMethod === "online" && !!c.bookingUrl && open;
  // Other courses a golfer might watch alongside this one: the five closest that book online.
  const nearby = coursesIn(c.region)
    .filter((o) => o.id !== c.id && o.bookingMethod === "online" && o.bookingUrl)
    .map((o) => ({ id: o.id, name: chipName(o.name), miles: milesBetween(c.lat, c.lng, o.lat, o.lng) }))
    .sort((a, b) => a.miles - b.miles)
    .slice(0, 5);
  // For the alert form's search box, and whether this golfer already has an alert here.
  const watchable = coursesIn(c.region)
    .filter((o) => o.bookingMethod === "online" && o.bookingUrl)
    .map((o) => ({ id: o.id, name: chipName(o.name) }))
    .sort((x, y) => x.name.localeCompare(y.name));
  const user = hasSheet ? await currentUser() : null;
  const watching = user
    ? (await alertsFor(user.id)).watches
        .filter((w) => !w.paused && w.course_ids.includes(c.id))
        .map((w) => ({ id: w.id, meta: `${w.play_days.length === 7 ? "every day" : w.play_days.map((d) => SHORT_DAYS[d]).join(", ")} · ${minuteText(watchFrom(w))}–${minuteText(watchTo(w))} · ${w.players} player${w.players > 1 ? "s" : ""}` }))
    : [];
  const sheet = hasSheet ? sampleSheet(c, f.date, today, nowMinuteIn(region.timeZone)) : [];
  const book = open ? bookAction(c) : offSeasonAction(c);
  const tap = (action: string) => ({ course: c.id, action, page: "course" as const, date: f.date, window: f.window, players: f.players });
  // Real road minutes from the golfer's start; none when no start is set (never a guessed town).
  const drive = f.origin ? driveMinutes(c.region, f.origin.lat, f.origin.lng).get(c.id) ?? null : null;
  const now = priceFor(c, f.date, f.range);
  const p = c.price;
  const query = filtersToQuery(f);
  const key = googleKey();
  const sun = sunTimes(f.date, c.lat, c.lng);
  const at = (d: Date) => clockIn(d, region.timeZone);
  const localHour = (d: Date) =>
    Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: region.timeZone }).format(d));
  // Last full hour you can start golf in daylight (the hour before last light).
  const playUntil = sun ? Math.min(18, localHour(sun.lastLight) - 1) : 18;
  const hourOf = (d: Date) => localHour(d) + d.getUTCMinutes() / 60; // e.g. 4:23pm -> 16.38
  const localDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: region.timeZone }).format(d);
  // Each radar hour carries the forecast rain chance at the course, so an empty map reads as "dry", not "broken".
  const frames = radar.map((fr) => {
    const d = new Date(fr.time);
    const h = forecast?.hours.find((x) => x.date === localDate(d) && x.hour === localHour(d));
    return { ...fr, rain: h?.rain };
  }).filter((fr) => fr.kind === "live" || (localHour(new Date(fr.time)) >= 6 && localHour(new Date(fr.time)) <= 20)); // golf hours only
  // Rain the forecast shows later today, after the last radar hour (the radar line mentions it).
  const lastFrame = frames.filter((fr) => fr.kind === "forecast").at(-1);
  const lastKey = lastFrame ? `${localDate(new Date(lastFrame.time))} ${String(localHour(new Date(lastFrame.time))).padStart(2, "0")}` : "";
  const laterHour = lastFrame
    ? forecast?.hours.find((h) => h.date === today && h.hour <= playUntil && h.rain >= 20 && `${h.date} ${String(h.hour).padStart(2, "0")}` > lastKey)
    : undefined;
  const later = laterHour ? { label: hourLabel(laterHour.hour).replace("a", "am").replace("p", "pm"), rain: laterHour.rain } : undefined;
  // Seven days for the weather list; each carries its own hours and sun times.
  const week: WeekDay[] = (forecast?.days ?? [])
    .filter((d) => d.date >= today && (d.high != null || d.low != null))
    .slice(0, 7)
    .map((d) => {
      const s = sunTimes(d.date, c.lat, c.lng);
      const hs = (forecast?.hours ?? []).filter((h) => h.date === d.date && h.hour >= 6 && h.hour <= 19);
      const until = s ? Math.min(18, localHour(s.lastLight) - 1) : 18;
      return {
        date: d.date,
        // "Today", then weekday names ("Thursday"): short enough to never cut off.
        label: d.date === today ? "Today" : new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(`${d.date}T12:00:00Z`)),
        sky: d.sky,
        rain: d.rain,
        amount: amountShort(hs),
        low: d.low ?? d.high!,
        high: d.high ?? d.low!,
        summary: verdict(hs, until),
        hours: hs,
        lines: s
          ? [
              { at: hourOf(s.sunrise), label: `Sunrise ${at(s.sunrise)}` },
              { at: hourOf(s.sunset), label: `Sunset ${at(s.sunset)} · dark at ${at(s.lastLight)}` },
            ]
          : [],
        light: s ? { from: hourOf(s.firstLight), to: hourOf(s.lastLight) } : undefined,
        day: s ? { from: hourOf(s.sunrise), to: hourOf(s.sunset) } : undefined,
      };
    });
  const tel = c.phone ? `tel:${c.phone.replace(/[^0-9+]/g, "")}` : null;
  const day = dayLabel(f.date, today);
  // Short previews for the "Jump to" links.
  const openCount = sheet.filter((t) => t.players >= f.players && Number(t.start.slice(11, 13)) >= f.range.from && Number(t.start.slice(11, 13)) < f.range.to).length;
  const jumpWeather = hours.length
    ? `${Math.min(...hours.map((h) => h.temp))}–${Math.max(...hours.map((h) => h.temp))}° · ${
        Math.max(...hours.map((h) => h.rain)) >= 30 ? `${Math.max(...hours.map((h) => h.rain))}% rain` : "dry"
      }`
    : "Forecast & radar";
  const roomFor = (from: number, to: number) =>
    sheet.filter((t) => {
      const h = Number(t.start.slice(11, 13));
      return h >= from && h < to && t.players >= f.players;
    });

  // One tee time card: time, holes, open spots, price. Opens the course's booking page.
  const card = (t: (typeof sheet)[number]) => {
    const ck = clock(t.start);
    const wet = weatherClass(dayHours, t.start).includes("wet");
    return (
      <li key={t.start} data-start={t.start}>
        <TrackedLink className={`teecard${wet ? " wet" : ""}`} href={t.bookUrl} newTab tap={tap("book")}>
          <span className="tc-time">
            {ck.slice(0, -1)}
            <small>{ck.endsWith("a") ? "AM" : "PM"}</small>
          </span>
          {(t.holes === 9 || wet) && (
            <span className="tc-holes">
              {t.holes === 9 ? "9 holes" : ""}{t.holes === 9 && wet ? " · " : ""}{wet && <span className="tc-wet">rain likely</span>}
            </span>
          )}
          <span className="tc-foot">
            <span className="tc-spots" aria-label={`${t.players} spots open`}>
              {Array.from({ length: 4 }, (_, i) => (
                <svg key={i} viewBox="0 0 10 12" width="10" height="12" className={i < t.players ? "on" : undefined} aria-hidden>
                  <circle cx="5" cy="3" r="2.4" />
                  <path d="M1 12c0-3 1.8-5 4-5s4 2 4 5z" />
                </svg>
              ))}
            </span>
            <span className="tc-price">{t.price != null ? `$${t.price}` : "Call"}</span>
          </span>
        </TrackedLink>
      </li>
    );
  };

  return (
    <div className="course" data-tab={hasSheet ? "times" : "weather"}>
      <HidePast timeZone={region.timeZone} />
      <RememberCourse id={c.id} />
      <ScrollHours />
      <Link className="back" href={`/results?${query}`}>
        ← All courses
      </Link>

      {/* Photos land here from Google (client side); nothing shows if there are none. */}
      <div id="cp-hero" />

      <header className="c-head">
        <h1>{c.name}</h1>
        <p className="c-sub">
          {c.city} · {layoutLabel(c)}{c.access.toLowerCase() !== "public" && ` · ${c.access}`}
          {lv && lv !== "average" && <> · <span className={`level lv-${lv}`}>{LEVELS[lv].label}</span></>}
          <span id="cp-rating" />
        </p>

        <p className="c-facts">
          <b>{now.amount != null ? `$${now.amount}` : "Rates not posted"}</b>
          {now.amount != null && <small> / player · {cartText(now.cart).toLowerCase()}{now.later && ` · $${now.later.amount} from ${minuteLabel(now.later.from)}`}</small>}
          <span className="dot">·</span>
          {drive != null ? (
            <>
              <b>{drive}</b>
              <small> min drive{f.origin && f.origin.key !== "here" ? ` from ${f.origin.label}` : ""}</small>
            </>
          ) : f.origin ? (
            <small>No drive time from your start</small>
          ) : (
            <StartPicker towns={region.origins} />
          )}
          {!open && (
            <>
              <span className="dot">·</span>
              <span className="c-closed">Closed now</span>
            </>
          )}
        </p>

        <div className="c-actions">
          {book.href ? (
            <TrackedLink className="btn primary" href={book.href} newTab={book.kind !== "call"} tap={tap(book.kind)}>
              {book.kind === "call" ? `Call ${c.phone}` : book.label}
            </TrackedLink>
          ) : (
            <span className="btn none">{book.label}</span>
          )}
          {book.kind === "book" && tel && (
            <TrackedLink className="btn alt" href={tel} newTab={false} tap={tap("call")}>
              Call
            </TrackedLink>
          )}
          <a className="btn alt" href={directionsUrl(c)} target="_blank" rel="noopener">
            Directions
          </a>
        </div>
        {!open && (
          <p className="c-note">
            Closed for the season on {day}. {opensText(c)}. Call the pro shop for season passes and gift cards.
          </p>
        )}
        {c.status === "check" && <p className="c-note">This course may be closed or not taking tee times. Call before you drive out.</p>}
      </header>

      <JumpNav
        items={[
          ...(hasSheet
            ? [{ id: "times", label: "Tee times", hint: openCount ? `${openCount} open for ${f.players}` : `None open for ${f.players}` }]
            : []),
          { id: "weather", label: "Weather", hint: jumpWeather },
          { id: "course", label: "Course", hint: [now.amount != null ? `$${now.amount}` : null, c.scorecard?.layouts[0]?.par ? `par ${c.scorecard.layouts[0].par}` : null].filter(Boolean).join(" · ") || "Rates · scorecard" },
          ...(key ? [{ id: "reviews", label: "Reviews", hint: "From Google" }] : []),
        ]}
        initial={hasSheet ? "times" : "weather"}
      />

      {/* Desktop: decide on the left (day, tee times, weather, reviews), look things up on the right.
          Phones: the wrappers vanish (display: contents) and the tabs show one panel at a time. */}
      <div className="c-cols">
      <div className="c-main">
      {/* Day picker for tee times (the Weather tab has its own week list). */}
      <div className="daypick">
        <span className="label-month">{monthsOf(Array.from({ length: 7 }, (_, i) => addDays(today, i)))}</span>
        <nav className="tiles" aria-label="Day">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => (
            <Link key={d} href={`/course/${c.id}?${filtersToQuery(f, { d })}`} aria-current={d === f.date} scroll={false}>
              <small>{d === today ? "Today" : new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</small>
              <b>{Number(d.slice(8))}</b>
            </Link>
          ))}
        </nav>
      </div>

      {hasSheet && (
        <section id="times" className="panel" aria-label="Tee times">

          <div className="filters">
            <nav className="seg-links" aria-label="Players">
              <span>Players</span>
              {[1, 2, 3, 4].map((n) => (
                <Link key={n} href={`/course/${c.id}?${filtersToQuery(f, { p: String(n) })}#times`} aria-current={n === f.players}>
                  {n}
                </Link>
              ))}
            </nav>
            <TimeRangeNav path={`/course/${c.id}`} query={query} value={f.range} />
          </div>
          {/* One list of times in order; the slider above already picks the part of the day. */}
          {(() => {
            const slots = roomFor(f.range.from, f.range.to);
            const twi = sun && f.range.to >= 16; // the round could run into dusk
            return (
              <div className="teelist">
                <p className="teelist-head">
                  <b>{slots.length ? `${slots.length} ${slots.length === 1 ? "time" : "times"} for ${f.players}` : `Nothing open for ${f.players}`}</b>
                  {twi && sun && <span>Sunset {at(sun.sunset)}</span>}
                </p>
                {slots.length > 0 && <ul className="teecards">{slots.slice(0, 12).map(card)}</ul>}
                {slots.length > 12 && (
                  <details className="more-times">
                    <summary>Show {slots.length - 12} more times</summary>
                    <ul className="teecards">{slots.slice(12).map(card)}</ul>
                  </details>
                )}
              </div>
            );
          })()}
          <WatchButton
            course={{ id: c.id, name: chipName(c.name) }}
            nearby={nearby}
            courses={watchable}
            watching={watching}
            day={weekday(f.date)}
            from={f.range.from}
            to={f.range.to}
            players={f.players}
          />
        </section>
      )}

      <section id="weather" className="panel">
        <div className="panel-head">
          <h2>Weather</h2>
          <span className="panel-sub">Tap a day to see its hours</span>
        </div>
        {week.length ? (
          <WeekWeather days={week} open={f.date} windows={f.range} />
        ) : (
          <p className="muted">{forecast ? "No forecast for these days yet." : "Weather is unavailable right now."}</p>
        )}

        {key && <RadarToggle apiKey={key} lat={c.lat} lng={c.lng} name={c.name} frames={frames} otherDay={f.date !== today} later={later} />}
        <p className="fine">Forecast: National Weather Service. Radar: NOAA.</p>
      </section>

      {key && (
        <section id="reviews" className="panel">
          <div className="panel-head">
            <h2>Reviews</h2>
            <span className="panel-sub">from Google</span>
          </div>
          <div id="cp-reviews" />
        </section>
      )}
      </div>
      <aside className="c-side">
      <section id="course" className="panel">
        <div className="panel-head">
          <h2>The course</h2>
        </div>

        <h3 className="sub">Green fees</h3>
        {p.kind ? (
          <>
            <ul className="rates">
              {p.weekday != null && (
                <li>
                  <span>Weekday</span>
                  <b>${p.weekday}</b>
                </li>
              )}
              {p.weekend != null && (
                <li>
                  <span>Weekend</span>
                  <b>${p.weekend}</b>
                </li>
              )}
              {(p.changes ?? []).map((ch) => (
                <li key={`${ch.days}${ch.from}`}>
                  <span>{ch.days === "all" ? "Any day" : ch.days === "weekend" ? "Weekend" : "Weekday"} from {minuteLabel(ch.from)}</span>
                  <b>${ch.amount}</b>
                </li>
              ))}
              {/* A twilight rate whose start time the course doesn't post: shown here only, never on cards. */}
              {p.twilight != null && !(p.changes ?? []).some((ch) => ch.amount === p.twilight) && (
                <li>
                  <span>Twilight*</span>
                  <b>${p.twilight}</b>
                </li>
              )}
              <li>
                <span>Cart</span>
                <b className={p.cartIncluded || p.cartFee != null ? undefined : "rates-text"}>{p.cartIncluded ? "Included" : p.cartFee != null ? `+$${p.cartFee}` : "Not posted"}</b>
              </li>
            </ul>
            <p className="fine">
              Per player, 18 holes.
              {p.weekendDays?.includes(5) && " Weekend rates start Friday."}
              {p.twilight != null && !(p.changes ?? []).some((ch) => ch.amount === p.twilight) && " *Twilight start time not posted."}
              {p.source && (
                <>
                  {" "}
                  From{" "}
                  {p.sourceUrl ? (
                    <a href={p.sourceUrl} target="_blank" rel="noopener">
                      {p.source}
                    </a>
                  ) : (
                    p.source
                  )}
                </>
              )}
              {p.checked && <>, checked {p.checked}</>}
              {p.source && "."}
            </p>
          </>
        ) : (
          <p>
            Not posted online.{" "}
            {c.phone ? (
              <>
                Call <a href={tel!}>{c.phone}</a> for green fees.
              </>
            ) : (
              "Ask the course when you book."
            )}
          </p>
        )}

        <h3 className="sub">Scorecard</h3>
        <Scorecard c={c} />

        <h3 className="sub">Contact &amp; location</h3>
        <dl className="facts">
          <dt>Booking</dt>
          <dd>
            {c.bookingMethod === "phone" ? "By phone" : c.bookingMethod === "walk-on" ? "Walk-on" : "Online"}
            {c.bookingSystem ? ` · ${c.bookingSystem}` : ""}
          </dd>
          {c.phone && (
            <>
              <dt>Phone</dt>
              <dd>
                <a href={tel!}>{c.phone}</a>
              </dd>
            </>
          )}
          {c.website && (
            <>
              <dt>Website</dt>
              <dd>
                <a href={c.website} target="_blank" rel="noopener">
                  {c.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                </a>
              </dd>
            </>
          )}
          <dt>Address</dt>
          <dd>
            {c.address ?? `${c.city}, ${c.state}`} ·{" "}
            <a href={directionsUrl(c)} target="_blank" rel="noopener">
              Directions
            </a>
          </dd>
        </dl>
        <div id="cp-map" />
      </section>
      </aside>
      </div>


      {key && <CoursePlace apiKey={key} placeId={c.placeId} name={c.name} city={c.city} state={c.state} lat={c.lat} lng={c.lng} />}

      {/* Book stays in thumb reach on phones, once the top Book button has scrolled away. */}
      {book.href && <BookBarReveal />}
      {book.href && (
        <div className="bookbar">
          <span className="bookbar-text">
            <b>{c.name}</b>
            {now.amount != null && <span>${now.amount} · {cartText(now.cart).toLowerCase()}</span>}
          </span>
          <TrackedLink className="btn" href={book.href} newTab={book.kind !== "call"} tap={tap(book.kind)}>
            {book.kind === "call" ? "Call" : book.label}
          </TrackedLink>
        </div>
      )}
    </div>
  );
}
