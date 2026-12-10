import Link from "next/link";
import JumpNav from "@/components/JumpNav";
import Scorecard from "@/components/Scorecard";
import { difficulty, LEVELS } from "@/lib/difficulty";
import { notFound } from "next/navigation";
import CoursePlace from "@/components/CoursePlace";
import RadarToggle from "@/components/RadarToggle";
import { DayList, HourlyRow, RainChart, verdict } from "@/components/WeatherParts";
import { radarFrames } from "@/lib/radar";
import { googleKey } from "@/lib/env";
import TrackedLink from "@/components/TrackedLink";
import { bookAction, directionsUrl, getCourse, layoutLabel, offSeasonAction, opensText, priceFor } from "@/lib/courses";
import { addDays, dayLabel, todayIn, WINDOWS } from "@/lib/dates";
import { nowMinuteIn, openForSamples, sampleSheet, sampleTeeTimesOn, withSamplePrice } from "@/lib/sampleTeeTimes";
import { clock, weatherClass } from "@/components/TimeChips";
import { rangeText } from "@/lib/weather";
import { clockIn, latestStart, sunTimes } from "@/lib/sun";
import { estimateDriveMinutes, getRegion, milesBetween } from "@/lib/regions";
import { filtersToQuery, readFilters } from "@/lib/search";
import { getForecast } from "@/lib/weather";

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
export default async function CoursePage({ params, searchParams }: Props) {
  const found = getCourse((await params).id);
  if (!found) notFound();
  const c = withSamplePrice(found);
  const f = readFilters({ ...(await searchParams), r: c.region });
  const region = getRegion(c.region);
  const lv = difficulty(c)?.level;
  const today = todayIn(region.timeZone);
  const forecast = await getForecast(c.lat, c.lng);
  const dayHours = forecast?.hours.filter((h) => h.date === f.date) ?? [];
  const hours = dayHours.filter((h) => h.hour >= 6 && h.hour <= 19);
  const open = openForSamples(c, f.date);
  const samples = sampleTeeTimesOn();
  const hasSheet = samples && c.bookingMethod === "online" && !!c.bookingUrl && open;
  const sheet = hasSheet ? sampleSheet(c, f.date, today, nowMinuteIn(region.timeZone)) : [];
  const book = open ? bookAction(c) : offSeasonAction(c);
  const tap = (action: string) => ({ course: c.id, action, page: "course" as const, date: f.date, window: f.window, players: f.players });
  const drive = estimateDriveMinutes(milesBetween(f.origin.lat, f.origin.lng, c.lat, c.lng));
  const now = priceFor(c, f.date, f.windows);
  const p = c.price;
  const query = filtersToQuery(f);
  const key = googleKey();
  const sun = sunTimes(f.date, c.lat, c.lng);
  const at = (d: Date) => clockIn(d, region.timeZone);
  const localHour = (d: Date) =>
    Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: region.timeZone }).format(d));
  const frames = key ? await radarFrames(region.timeZone) : [];
  const tel = c.phone ? `tel:${c.phone.replace(/[^0-9+]/g, "")}` : null;
  const day = dayLabel(f.date, today);
  // Short previews for the "Jump to" links.
  const openCount = sheet.filter((t) => t.players >= f.players).length;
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
      <li key={t.start}>
        <TrackedLink className={`teecard${wet ? " wet" : ""}`} href={t.bookUrl} newTab tap={tap("book")}>
          <span className="tc-time">
            {ck.slice(0, -1)}
            <small>{ck.endsWith("a") ? "AM" : "PM"}</small>
          </span>
          <span className="tc-holes">
            {t.holes} holes{wet ? " · rain likely" : ""}
          </span>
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
      <Link className="back" href={`/results?${query}`}>
        ← All courses
      </Link>

      {/* Photos land here from Google (client side); nothing shows if there are none. */}
      <div id="cp-hero" />

      <header className="c-head">
        <h1>{c.name}</h1>
        <p className="c-sub">
          {c.city} · {layoutLabel(c)} · {c.access}
          {lv && <> · <a href="#course" className={`level lv-${lv}`}>{LEVELS[lv].label}</a></>}
          <span id="cp-rating" />
        </p>

        <dl className="c-stats">
          <div>
            <dt>{now.kind === "sample" ? "Sample price" : "Green fee"}</dt>
            <dd>
              {now.amount != null ? (
                <>
                  ${now.amount}
                  <small> / player</small>
                </>
              ) : (
                <small>Not posted</small>
              )}
            </dd>
          </div>
          <div>
            <dt>Drive</dt>
            <dd>
              {drive}
              <small> min</small>
            </dd>
          </div>
          <div>
            <dt>Season</dt>
            <dd className={open ? "ok" : "off"}>
              <small>{open ? "Open" : "Closed now"}</small>
            </dd>
          </div>
        </dl>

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
          ...(key ? [{ id: "reviews", label: "Reviews", hint: "What golfers say" }] : []),
        ]}
        initial={hasSheet ? "times" : "weather"}
      />

      {/* Day picker shared by tee times and weather. */}
      <nav className="daypick" aria-label="Day">
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => {
          const wd = d === today ? "Today" : new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
          return (
            <Link key={d} href={`/course/${c.id}?${filtersToQuery(f, { d })}`} aria-current={d === f.date} scroll={false}>
              <b>{wd}</b>
              <span>{Number(d.slice(8))}</span>
            </Link>
          );
        })}
      </nav>

      {hasSheet && (
        <section id="times" className="panel">
          <div className="panel-head">
            <h2>Tee times</h2>
            <span className="tag-sample">Sample times</span>
          </div>

          <div className="filters">
            <nav className="seg-links" aria-label="Players">
              <span>Players</span>
              {[1, 2, 3, 4].map((n) => (
                <Link key={n} href={`/course/${c.id}?${filtersToQuery(f, { p: String(n) })}#times`} aria-current={n === f.players}>
                  {n}
                </Link>
              ))}
            </nav>
            <nav className="seg-links wins" aria-label="Time of day">
              {WINDOWS.map((win) => {
                const on = f.windows.includes(win.key);
                const next = on ? f.windows.filter((k) => k !== win.key) : [...f.windows, win.key];
                const t = WINDOWS.map((w) => w.key)
                  .filter((k) => next.includes(k))
                  .join(",");
                return (
                  <Link key={win.key} href={`/course/${c.id}?${filtersToQuery(f, { t: t || win.key })}#times`} aria-current={on}>
                    {win.label} <small>{roomFor(win.hours[0], win.hours[1]).length}</small>
                  </Link>
                );
              })}
            </nav>
          </div>

          {WINDOWS.filter((win) => f.windows.includes(win.key)).map((win) => {
            const slots = roomFor(win.hours[0], win.hours[1]);
            const wx = rangeText(dayHours.filter((h) => h.hour >= win.hours[0] && h.hour < win.hours[1]));
            return (
              <div key={win.key} className="teeblock">
                <div className="teeblock-head">
                  <b>{win.label}</b>
                  {wx && (
                    <span>
                      {wx}
                      {win.key === "twilight" && sun ? ` · sunset ${at(sun.sunset)}` : ""}
                    </span>
                  )}
                </div>
                {slots.length ? (
                  <>
                    <ul className="teecards">{slots.slice(0, 6).map(card)}</ul>
                    {slots.length > 6 && (
                      <details className="more-times">
                        <summary>
                          Show {slots.length - 6} more {win.label.toLowerCase()} times
                        </summary>
                        <ul className="teecards">{slots.slice(6).map(card)}</ul>
                      </details>
                    )}
                  </>
                ) : (
                  <p className="empty-note">
                    Nothing open for {f.players} {win.label.toLowerCase()}. Try another time or fewer players.
                  </p>
                )}
              </div>
            );
          })}
          <p className="fine">Made-up times for testing. Tap one to open the course&apos;s own booking page.</p>
        </section>
      )}

      <section id="weather" className="panel">
        <div className="panel-head">
          <h2>Weather</h2>
          <span className="panel-sub">{day}</span>
        </div>
        {hours.length ? (
          <>
            {verdict(hours) && <p className="verdict">{verdict(hours)}</p>}
            <HourlyRow
              hours={hours}
              windows={f.windows}
              wind
              night={sun ? (h) => h < localHour(sun.sunrise) || h > localHour(sun.sunset) : undefined}
            />
            {Math.max(...hours.map((h) => h.rain)) >= 20 && <RainChart hours={hours} windows={f.windows} />}
          </>
        ) : (
          <p className="muted">{forecast ? "No hourly forecast for this day yet." : "Weather is unavailable right now."}</p>
        )}

        {sun && (
          <details className="fold-row">
            <summary>
              <span>Daylight</span>
              <b>
                Sunset {at(sun.sunset)} · tee off by {at(latestStart(sun, 18))} for 18
              </b>
            </summary>
            <ol className="daylight">
              <li>
                <b>{at(sun.firstLight)}</b>
                <span>First light</span>
              </li>
              <li>
                <b>{at(sun.sunrise)}</b>
                <span>Sunrise</span>
              </li>
              <li>
                <b>{at(sun.sunset)}</b>
                <span>Sunset</span>
              </li>
              <li>
                <b>{at(sun.lastLight)}</b>
                <span>Last light</span>
              </li>
              <li>
                <b>{at(sun.dark)}</b>
                <span>Dark</span>
              </li>
            </ol>
            <p className="fine">
              Tee off by <b>{at(latestStart(sun, 18))}</b> for 18 or <b>{at(latestStart(sun, 9))}</b> for 9 to finish before last light, the
              last time you can follow a ball in the air.
            </p>
          </details>
        )}

        {forecast && forecast.days.length > 0 && (
          <details className="fold-row">
            <summary>
              <span>Next 7 days</span>
              <b>
                {weekGist(forecast.days)}
              </b>
            </summary>
            <DayList days={forecast.days} todayLabel={(d) => dayLabel(d, today)} />
          </details>
        )}
        {key && <RadarToggle apiKey={key} lat={c.lat} lng={c.lng} name={c.name} frames={frames} />}
        <p className="fine">Forecast: National Weather Service. Radar: NOAA.</p>
      </section>

      <section id="course" className="panel">
        <div className="panel-head">
          <h2>The course</h2>
        </div>

        <h3 className="sub">Green fees{p.kind === "sample" ? " (sample, not real)" : ""}</h3>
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
              {p.twilight != null && (
                <li>
                  <span>Twilight</span>
                  <b>${p.twilight}</b>
                </li>
              )}
            </ul>
            <p className="fine">
              Per player.
              {p.kind === "posted" && p.cartIncluded != null && (p.cartIncluded ? " Cart included." : " Cart not included.")}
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

      {key && (
        <section id="reviews" className="panel">
          <div className="panel-head">
            <h2>Reviews</h2>
            <span className="panel-sub">from Google</span>
          </div>
          <div id="cp-reviews" />
        </section>
      )}

      {key && <CoursePlace apiKey={key} placeId={c.placeId} name={c.name} city={c.city} state={c.state} lat={c.lat} lng={c.lng} />}

      {/* Book stays in thumb reach on phones. */}
      {book.href && (
        <div className="bookbar">
          <span className="bookbar-text">
            <b>{c.name}</b>
            <span>{now.amount != null ? `$${now.amount} · ${now.label.toLowerCase()}` : "Rates not posted"}</span>
          </span>
          <TrackedLink className="btn" href={book.href} newTab={book.kind !== "call"} tap={tap(book.kind)}>
            {book.kind === "call" ? "Call" : book.label}
          </TrackedLink>
        </div>
      )}
    </div>
  );
}

// One line for the folded 7-day forecast: the temperature range, and the wet days.
function weekGist(days: { name: string; high: number | null; low: number | null; rain: number }[]): string {
  const temps = days.flatMap((d) => [d.high, d.low]).filter((t): t is number => t != null);
  const wet = days.filter((d) => d.rain >= 50).map((d) => d.name.slice(0, 3));
  const range = temps.length ? `${Math.min(...temps)}–${Math.max(...temps)}°` : "";
  return [range, wet.length ? `rain ${wet.join(", ")}` : "mostly dry"].filter(Boolean).join(" · ");
}
