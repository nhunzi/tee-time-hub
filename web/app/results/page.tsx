import Link from "next/link";
import PlotMap from "@/components/PlotMap";
import ResultsMap from "@/components/ResultsMap";
import { googleKey } from "@/lib/env";
import TrackedLink from "@/components/TrackedLink";
import { bookAction, layoutLabel, offSeasonAction, opensText } from "@/lib/courses";
import { addDays, dayLabel, defaultWhen, hourIn, todayIn, WINDOWS, windowsLabel } from "@/lib/dates";
import { filtersToQuery, readFilters, search, type Filters, type Result, type Sort } from "@/lib/search";
import { sampleTeeTimesOn } from "@/lib/sampleTeeTimes";
import CloseOnOutside from "@/components/CloseOnOutside";
import SampleNotice from "@/components/SampleNotice";
import TimeChips from "@/components/TimeChips";
import CoursePhoto from "@/components/CoursePhoto";
import CourseRating from "@/components/CourseRating";
import { HourlyRow, SkyIcon, tempColor } from "@/components/WeatherParts";
import { inWindows } from "@/lib/dates";
import { weatherText } from "@/lib/weather";
import { difficulty, LEVELS } from "@/lib/difficulty";
import { clockIn, sunTimes } from "@/lib/sun";

export const metadata = { title: "Courses · 518 Tee Times" };

// Sort menu, grouped like a booking site's "Sort by". `times` = needs tee sheets.
const SORTS: { group: string; items: { key: Sort; label: string; hint: string; times?: boolean }[] }[] = [
  { group: "", items: [{ key: "recommended", label: "Recommended", hint: "Best mix of price, drive and weather" }] },
  {
    group: "Price and drive",
    items: [
      { key: "price", label: "Lowest price", hint: "Cheapest green fee for your time" },
      { key: "distance", label: "Shortest drive", hint: "Closest to you first" },
    ],
  },
  { group: "Conditions", items: [{ key: "weather", label: "Best weather", hint: "Driest and calmest at your time" }] },
  {
    group: "Tee times",
    items: [
      { key: "earliest", label: "Earliest tee time", hint: "Get out first", times: true },
      { key: "latest", label: "Latest tee time", hint: "Play later in the day", times: true },
      { key: "times", label: "Most times open", hint: "The most choice for your group", times: true },
    ],
  },
  {
    group: "The course",
    items: [
      { key: "easiest", label: "Easiest first", hint: "Lowest slope rating first" },
      { key: "hardest", label: "Hardest first", hint: "Highest slope rating first" },
    ],
  },
];
const SORT_LABEL = Object.fromEntries(SORTS.flatMap((g) => g.items.map((i) => [i.key, i.label]))) as Record<Sort, string>;

export default async function Results({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const f = readFilters(params);
  const view = params.view === "map" ? "map" : "list";
  const { results, weatherLoaded, openCount, strip } = await search(f);
  const today = todayIn(f.region.timeZone);
  const w = windowsLabel(f.windows);
  const query = filtersToQuery(f);
  const hasSheets = sampleTeeTimesOn();
  const quick: { label: string; on: boolean; change: Record<string, string | null> }[] = [
    ...(hasSheets ? [{ label: "Times open", on: f.avail, change: { avail: f.avail ? null : "1" } }] : []),
    { label: "Dry", on: f.dry, change: { dry: f.dry ? null : "1" } },
    { label: f.maxPrice ? `Under $${f.maxPrice}` : "Under $40", on: !!f.maxPrice, change: { max: f.maxPrice ? null : "40" } },
    { label: f.maxDrive ? `Within ${f.maxDrive} min` : "Within 20 min", on: !!f.maxDrive, change: { drive: f.maxDrive ? null : "20" } },
    { label: "18 holes", on: f.holes === 18, change: { h: f.holes === 18 ? null : "18" } },
    { label: "9 holes", on: f.holes === 9, change: { h: f.holes === 9 ? null : "9" } },
    { label: "Beginner-friendly", on: f.level === "easy", change: { lv: f.level === "easy" ? null : "easy" } },
    { label: "Challenging", on: f.level === "hard", change: { lv: f.level === "hard" ? null : "hard" } },
  ];
  const key = googleKey();
  const sun = sunTimes(f.date, f.origin.lat, f.origin.lng);
  // Searching today for a time that's already over (e.g. "Morning" at 10am): say so and offer what's next.
  const hour = hourIn(f.region.timeZone);
  const passed = f.date === today && WINDOWS.filter((x) => f.windows.includes(x.key)).every((x) => hour >= x.hours[1] - 0.25);
  const next = passed ? defaultWhen(today, hour) : null;

  return (
    <>
      {/* The whole search as one tappable bar: tap to change anything. */}
      <Link href={`/?${query}`} className="searchbar">
        <span className="searchbar-text">
          <b>{dayLabel(f.date, today)} · {w.label}</b>
          <span>
            {w.text} · {f.players} player{f.players > 1 ? "s" : ""} · from {f.origin.label}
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
          <Link key={d} href={`/results?${filtersToQuery(f, { d })}${view === "map" ? "&view=map" : ""}`} aria-current={d === f.date}>
            {dayLabel(d, today)}
          </Link>
        ))}
      </nav>
      {next && (
        <p className="passed">
          {w.label} tee times for today have passed.{" "}
          <Link href={`/results?${filtersToQuery(f, { d: next.date, t: next.window })}`}>
            Show {next.date === today ? "" : "tomorrow "}{WINDOWS.find((x) => x.key === next.window)!.label.toLowerCase()}{next.date === today ? " today" : ""}
          </Link>
        </p>
      )}
      {f.windows.includes("twilight") && sun && (
        <p className="small muted">Sunset {clockIn(sun.sunset, f.region.timeZone)}, last light {clockIn(sun.lastLight, f.region.timeZone)}.</p>
      )}

      <div className="bar">
        <details className="sortmenu" data-dismiss>
          <summary>
            <span className="sortmenu-k">Sort</span> <b>{SORT_LABEL[f.sort]}</b>
            <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
          </summary>
          <div className="sortmenu-list">
            {SORTS.map((g) => {
              const items = g.items.filter((i) => !i.times || hasSheets);
              if (!items.length) return null;
              return (
                <div key={g.group || "top"}>
                  {g.group && <p className="sortmenu-group">{g.group}</p>}
                  {items.map((i) => (
                    <Link key={i.key} href={`/results?${filtersToQuery(f, { sort: i.key === "recommended" ? null : i.key })}${view === "map" ? "&view=map" : ""}`} aria-current={f.sort === i.key}>
                      <b>{i.label}</b>
                      <small>{i.hint}</small>
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </details>
        <CloseOnOutside />
        <span className="bar-count">{results.length} course{results.length === 1 ? "" : "s"}</span>
        <nav className="toggle" aria-label="View">
          <Link href={`/results?${query}`} aria-current={view === "list"}>List</Link>
          <Link href={`/results?${query}&view=map`} aria-current={view === "map"}>Map</Link>
        </nav>
      </div>

      {/* One-tap filters, like a booking site's quick filters. Tap again to remove. */}
      <nav className="quick" aria-label="Quick filters">
        {[...quick.filter((q) => q.on), ...quick.filter((q) => !q.on)].map((q) => (
          <Link key={q.label} href={`/results?${filtersToQuery(f, q.change)}${view === "map" ? "&view=map" : ""}`} aria-pressed={q.on} className="quick-chip">
            {q.label}
            {q.on && <span aria-hidden="true"> ×</span>}
          </Link>
        ))}
      </nav>

      {view === "list" && strip.length >= 3 && (() => {
        const inW = strip.filter((h) => inWindows(h.hour, f.windows));
        const hs = inW.length ? inW : strip;
        const lo = Math.min(...hs.map((h) => h.temp)), hi = Math.max(...hs.map((h) => h.temp));
        const rain = Math.max(...hs.map((h) => h.rain)), wind = Math.max(...hs.map((h) => h.wind));
        const sky = hs[Math.floor(hs.length / 2)].sky;
        return (
          <details className="wx" style={{ borderLeftColor: tempColor(Math.round((lo + hi) / 2)) }}>
            <summary>
              <SkyIcon sky={sky} />
              <span className="wx-line">
                <b>{lo}°</b>
                <span className="wx-range" style={{ background: `linear-gradient(to right, ${tempColor(lo)}, ${tempColor(hi)})` }} />
                <b>{hi}°</b>
                <span className={rain >= 20 ? "wx-wet" : "wx-dry"}>{rain >= 20 ? `${rain}% rain` : "Dry"}</span>
                <span className={wind >= 13 ? "wx-windy" : "wx-calm"}>{wind >= 13 ? `Wind ${wind} mph` : "Light wind"}</span>
                              </span>
              <span className="wx-more">Hourly</span>
            </summary>
            <HourlyRow hours={strip} windows={f.windows} wind />
            <p className="small muted">Near {f.origin.label}. Your tee time is underlined. Blue line under a tee time below: rain likely.</p>
          </details>
        );
      })()}

      {sampleTeeTimesOn() && <SampleNotice />}

      {results.length > 0 && openCount === 0 && (
        <div className="notice">
          Courses here are closed for the season on this date. Most open in April. Call ahead for season passes and gift cards.
        </div>
      )}

      {results.length === 0 ? (
        <p className="empty">No courses match. Try a longer drive or a higher price.</p>
      ) : view === "map" && key ? (
        <ResultsMap
          apiKey={key}
          origin={{ lat: f.origin.lat, lng: f.origin.lng, label: f.origin.label }}
          points={results.slice(0, 40).map((r, i) => ({ id: r.course.id, name: r.course.name, lat: r.course.lat, lng: r.course.lng, drive: r.drive, rank: i + 1 }))}
          query={query}
        />
      ) : view === "map" ? (
        <PlotMap results={results.slice(0, 40)} origin={f.origin} query={query} />
      ) : (
        <ol className="rows">
          {results.map((r, i) => (
            <Row key={r.course.id} r={r} f={f} query={query} photoKey={i < 5 ? key : null} ratingKey={key} />
          ))}
        </ol>
      )}

      <p className="small muted" style={{ marginTop: 14 }}>
        {results.length} public courses. Drive times are estimates from straight-line distance. Rates come from each course&apos;s own website, with the date we checked.
        {!weatherLoaded && openCount > 0 && ` No forecast for ${w.label.toLowerCase()} ${dayLabel(f.date, today).toLowerCase()}: the time may have passed, or it's beyond the 7-day forecast.`}
      </p>
    </>
  );
}

// The top five courses get a photo (Google charges per photo, so not every row);
// every course gets its Google rating, loaded as the card scrolls into view.
function Row({ r, f, query, photoKey, ratingKey }: { r: Result; f: Filters; query: string; photoKey: string | null; ratingKey: string | null }) {
  const c = r.course;
  const book = r.open ? bookAction(c) : offSeasonAction(c);
  const p = r.price;
  const players = f.players;
  const lv = difficulty(c)?.level;
  return (
    <li className={`row${r.open ? "" : " closed"}`}>
      {photoKey && c.placeId && <CoursePhoto apiKey={photoKey} placeId={c.placeId} name={c.name} href={`/course/${c.id}?${query}`} />}
      <div>
        <Link className="row-name" href={`/course/${c.id}?${query}`}>{c.name}</Link>
        {ratingKey && c.placeId && <CourseRating apiKey={ratingKey} placeId={c.placeId} withPhotos={!!photoKey} />}
        <div className="row-meta">{c.city} · {layoutLabel(c)} · {c.access}{lv && lv !== "average" && <> · <span className={`level lv-${lv}`}>{LEVELS[lv].label}</span></>}</div>
        <div className="row-facts">
          <span>{r.drive} min drive</span>
          {r.open && r.weather && <span>{weatherText(r.weather)}</span>}
        </div>
        {r.times && <TimeChips times={r.times} hours={r.hours} href={`/course/${c.id}?${query}#times`} />}
        {r.open ? r.reason && <div className="row-reason">{r.reason}</div> : <div className="row-closed">Closed for the season · {opensText(c)}</div>}
      </div>
      <div className="row-side">
        {p.amount != null ? (
          <>
            <div className="price"><small>from </small>${p.amount}</div>
            <div className="price-note">
              {p.label.toLowerCase()}
              {players > 1 ? ` · $${p.amount * players} for ${players}` : ""}
            </div>
          </>
        ) : (
          <div className="price-note">Rates not posted</div>
        )}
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
