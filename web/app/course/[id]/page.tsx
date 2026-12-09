import Link from "next/link";
import { notFound } from "next/navigation";
import CoursePlace from "@/components/CoursePlace";
import RadarToggle from "@/components/RadarToggle";
import { DayList, HourlyRow, RainChart, verdict } from "@/components/WeatherParts";
import { radarFrames } from "@/lib/radar";
import { googleKey } from "@/lib/env";
import TrackedLink from "@/components/TrackedLink";
import { bookAction, directionsUrl, getCourse, layoutLabel, offSeasonAction, opensText, priceFor, seasonText } from "@/lib/courses";
import { addDays, dayLabel, inWindows, longDayLabel, todayIn, WINDOWS, windowsLabel } from "@/lib/dates";
import { nowMinuteIn, openForSamples, sampleSheet, sampleTeeTimesOn, withSamplePrice } from "@/lib/sampleTeeTimes";
import SampleNotice from "@/components/SampleNotice";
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

export default async function CoursePage({ params, searchParams }: Props) {
  const found = getCourse((await params).id);
  if (!found) notFound();
  const c = withSamplePrice(found);
  const sp = await searchParams;
  const f = readFilters({ ...sp, r: c.region });
  const region = getRegion(c.region);
  const today = todayIn(region.timeZone);
  const w = windowsLabel(f.windows);
  const forecast = await getForecast(c.lat, c.lng);
  const dayHours = forecast?.hours.filter((h) => h.date === f.date) ?? [];
  const hours = dayHours.filter((h) => h.hour >= 6 && h.hour <= 19);
  const open = openForSamples(c, f.date);
  const samples = sampleTeeTimesOn() && c.bookingMethod === "online" && !!c.bookingUrl && open;
  const sheet = samples ? sampleSheet(c, f.date, today, nowMinuteIn(region.timeZone)) : [];
  const book = open ? bookAction(c) : offSeasonAction(c);
  const tap = (action: string) => ({ course: c.id, action, page: "course" as const, date: f.date, window: f.window, players: f.players });
  const drive = estimateDriveMinutes(milesBetween(f.origin.lat, f.origin.lng, c.lat, c.lng));
  const now = priceFor(c, f.date, f.windows);
  const p = c.price;
  const query = filtersToQuery(f);
  const key = googleKey();
  const sun = sunTimes(f.date, c.lat, c.lng);
  const at = (d: Date) => clockIn(d, region.timeZone);
  const localHour = (d: Date) => Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: region.timeZone }).format(d));
  const frames = key ? await radarFrames(region.timeZone) : [];

  return (
    <>
      <div className="course-head">
        <div className="crumbs"><Link href={`/results?${query}`}>← All courses · {dayLabel(f.date, today)} {w.label.toLowerCase()}</Link></div>
        <h1>{c.name}</h1>
        <div className="course-sub">
          {c.city}, {c.state} · {layoutLabel(c)} · {c.access} · {drive} min from {f.origin.label}
        </div>
        <div className="cta">
          {book.href ? (
            <TrackedLink className="btn" href={book.href} newTab={book.kind !== "call"} tap={tap(book.kind)}>
              {book.kind === "call" ? `Call ${c.phone}` : book.label}
            </TrackedLink>
          ) : (
            <span className="btn none">{book.label}</span>
          )}
          {book.kind === "book" && c.phone && (
            <TrackedLink className="btn alt" href={`tel:${c.phone.replace(/[^0-9+]/g, "")}`} newTab={false} tap={tap("call")}>Call</TrackedLink>
          )}
          <a className="btn alt" href={directionsUrl(c)} target="_blank" rel="noopener">Directions</a>
        </div>
        {!open && <div className="notice">Closed for the season on this date. {opensText(c)}. Call the pro shop for season passes, gift cards and opening dates.</div>}
        {c.status === "check" && <div className="notice">This course may be closed or not taking tee times. Call before you drive out.</div>}
      </div>

      {/* Jump to a section; sticks to the top while scrolling. */}
      <nav className="jump" aria-label="On this page">
        {samples && <a href="#times">Tee times</a>}
        <a href="#weather">Weather</a>
        <a href="#rates">Rates</a>
        {key && <a href="#reviews">Photos &amp; reviews</a>}
        <a href="#course">Course</a>
      </nav>

      {samples && (
        <section id="times">
          <h2>Tee times · {longDayLabel(f.date)}</h2>
          <SampleNotice />
          <nav className="tabs days" aria-label="Day">
            {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => (
              <Link key={d} href={`/course/${c.id}?${filtersToQuery(f, { d })}#times`} aria-current={d === f.date}>
                {dayLabel(d, today)}
              </Link>
            ))}
          </nav>
          {/* Group size, like a booking site: only times with room for everyone are shown. */}
          <nav className="seg-links" aria-label="Players">
            <span>Players</span>
            {[1, 2, 3, 4].map((n) => (
              <Link key={n} href={`/course/${c.id}?${filtersToQuery(f, { p: String(n) })}#times`} aria-current={n === f.players}>{n}</Link>
            ))}
          </nav>
          {/* Time of day: tap to show or hide each part of the day; counts are times with room. */}
          <nav className="seg-links wins" aria-label="Time of day">
            {WINDOWS.map((win) => {
              const n = sheet.filter((t) => {
                const h = Number(t.start.slice(11, 13));
                return h >= win.hours[0] && h < win.hours[1] && t.players >= f.players;
              }).length;
              const on = f.windows.includes(win.key);
              const next = on ? f.windows.filter((k) => k !== win.key) : [...f.windows, win.key];
              const t = WINDOWS.map((w) => w.key).filter((k) => next.includes(k)).join(",");
              return (
                <Link key={win.key} href={`/course/${c.id}?${filtersToQuery(f, { t: t || win.key })}#times`} aria-current={on}>
                  {win.label} <small>{n}</small>
                </Link>
              );
            })}
          </nav>
          {WINDOWS.filter((win) => f.windows.includes(win.key)).map((win) => {
            const slots = sheet.filter((t) => {
              const h = Number(t.start.slice(11, 13));
              return h >= win.hours[0] && h < win.hours[1] && t.players >= f.players;
            });
            const wx = rangeText(dayHours.filter((h) => h.hour >= win.hours[0] && h.hour < win.hours[1]));
            return (
              <div key={win.key} className={`teeblock${f.windows.includes(win.key) ? " picked" : ""}`}>
                <div className="teeblock-head">
                  <b>{win.label}</b>
                  <span>{slots.length ? `${slots.length} time${slots.length > 1 ? "s" : ""}` : "None open"}</span>
                  {wx && <span className="teeblock-wx">{wx}{win.key === "twilight" && sun ? ` · sunset ${at(sun.sunset)}` : ""}</span>}
                </div>
                {slots.length > 0 && (
                  <ul className="teecards">
                    {slots.map((t) => {
                      const [hm, ap] = [clock(t.start).slice(0, -1), clock(t.start).slice(-1) === "a" ? "AM" : "PM"];
                      const wet = weatherClass(dayHours, t.start).includes("wet");
                      return (
                        <li key={t.start}>
                          <TrackedLink className={`teecard${wet ? " wet" : ""}`} href={t.bookUrl} newTab tap={tap("book")}>
                            <span className="tc-time">{hm}<small>{ap}</small></span>
                            <span className="tc-holes">{t.holes} holes{wet ? " · rain likely" : ""}</span>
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
                    })}
                  </ul>
                )}
              </div>
            );
          })}
          {sheet.length === 0 && <p className="muted">No more tee times today.</p>}
          <p className="small muted">
            {now.amount != null ? `$${now.amount} per player (${now.label.toLowerCase()}). ` : "Rates not posted. "}
            Tap a time to book it on the course&apos;s own site. Person icons: open spots.
          </p>
        </section>
      )}

      {key && <div id="reviews" className="anchor" />}
      {key && <CoursePlace apiKey={key} placeId={c.placeId} name={c.name} city={c.city} state={c.state} lat={c.lat} lng={c.lng} />}

      <h2 id="rates">Rates</h2>
      {p.kind ? (
        <table className="card">
          <thead><tr><th>{p.kind === "sample" ? "Sample green fee (not real), per player" : "Green fee, per player"}</th><th className="num">Price</th></tr></thead>
          <tbody>
            {p.weekday != null && <tr><td>Weekday</td><td className="num">${p.weekday}</td></tr>}
            {p.weekend != null && <tr><td>Weekend</td><td className="num">${p.weekend}</td></tr>}
            {p.twilight != null && <tr><td>Twilight</td><td className="num">${p.twilight}</td></tr>}
          </tbody>
        </table>
      ) : (
        <p>This course hasn&apos;t posted rates online, or we haven&apos;t collected them yet. {c.phone ? `Call ${c.phone} for green fees.` : "Check with the course when you book."}</p>
      )}
      {p.kind === "posted" && p.cartIncluded != null && <p className="small">{p.cartIncluded ? "Cart included." : "Cart not included."}</p>}
      <p className="small muted">
        {p.source && <>Source: {p.sourceUrl ? <a href={p.sourceUrl} target="_blank" rel="noopener">{p.source}</a> : p.source}. </>}
        {p.checked && <>Checked {p.checked}. </>}
        {now.amount != null && <>For {dayLabel(f.date, today)} {w.label.toLowerCase()}: ${now.amount} ({now.label.toLowerCase()}).</>}
      </p>

      <h2 id="weather">Weather · {longDayLabel(f.date)}</h2>
      {hours.length ? (
        <>
          {verdict(hours) && <p className="verdict">{verdict(hours)}</p>}
          <HourlyRow
            hours={hours}
            windows={f.windows}
            wind
            night={sun ? (h) => h < localHour(sun.sunrise) || h > localHour(sun.sunset) : undefined}
          />
          {Math.max(...hours.map((h) => h.rain)) >= 10 ? (
            <RainChart hours={hours} windows={f.windows} />
          ) : (
            <p className="small muted">No rain expected. Underlined hours: your tee time. Arrows: wind direction, mph.</p>
          )}
        </>
      ) : (
        <p className="muted">{forecast ? "No hourly forecast for this day yet." : "Weather is unavailable right now."}</p>
      )}
      {forecast && forecast.days.length > 0 && (
        <>
          <h3 className="sub">Next 7 days</h3>
          <DayList days={forecast.days} todayLabel={(d) => dayLabel(d, today)} />
        </>
      )}
      {key && <RadarToggle apiKey={key} lat={c.lat} lng={c.lng} name={c.name} frames={frames} />}
      <p className="small muted">National Weather Service forecast. Radar from NOAA via Iowa State.</p>

      {sun && (
        <>
          <h2>Daylight · {longDayLabel(f.date)}</h2>
          <ol className="daylight">
            <li><b>{at(sun.firstLight)}</b><span>First light</span></li>
            <li><b>{at(sun.sunrise)}</b><span>Sunrise</span></li>
            <li><b>{at(sun.sunset)}</b><span>Sunset</span></li>
            <li><b>{at(sun.lastLight)}</b><span>Last light</span></li>
            <li><b>{at(sun.dark)}</b><span>Dark</span></li>
          </ol>
          <p className="small">
            First light is when you can see a ball off the tee. Last light, about half an hour after sunset, is the last time you can
            follow one in the air; after dark you can&apos;t play. To finish before last light at a normal pace, tee off by{" "}
            <b>{at(latestStart(sun, 18))}</b> for 18 or <b>{at(latestStart(sun, 9))}</b> for 9.
          </p>
        </>
      )}

      <h2 id="course">Course</h2>
      <dl className="facts">
        <dt>Season</dt><dd>{seasonText(c)}</dd>
        <dt>Holes</dt><dd>{layoutLabel(c)}</dd>
        <dt>Access</dt><dd>{c.access}</dd>
        <dt>Booking</dt>
        <dd>
          {c.bookingSystem ?? "System unknown"}
          {c.bookingMethod === "phone" && " · by phone"}
          {c.bookingMethod === "walk-on" && " · walk-on"}
        </dd>
        {c.phone && <><dt>Phone</dt><dd><a href={`tel:${c.phone.replace(/[^0-9+]/g, "")}`}>{c.phone}</a></dd></>}
        {c.website && <><dt>Website</dt><dd><a href={c.website} target="_blank" rel="noopener">{c.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></dd></>}
        <dt>Location</dt>
        <dd>
          {c.address ?? `${c.city}, ${c.state}`}
          {c.coordQuality !== "checked" && c.coordQuality !== "OpenStreetMap" && (
            <span className="muted small"> · map pin is approximate</span>
          )}
        </dd>
      </dl>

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
    </>
  );
}
