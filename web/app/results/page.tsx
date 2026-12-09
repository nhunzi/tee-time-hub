import Link from "next/link";
import PlotMap from "@/components/PlotMap";
import ResultsMap from "@/components/ResultsMap";
import { googleKey } from "@/lib/env";
import TrackedLink from "@/components/TrackedLink";
import { bookAction, layoutLabel, offSeasonAction, opensText } from "@/lib/courses";
import { addDays, dayLabel, getWindow, todayIn } from "@/lib/dates";
import { filtersToQuery, readFilters, search, type Filters, type Result, type Sort } from "@/lib/search";
import { sampleTeeTimesOn } from "@/lib/sampleTeeTimes";
import SampleNotice from "@/components/SampleNotice";
import TimeChips from "@/components/TimeChips";
import CoursePhoto from "@/components/CoursePhoto";
import WeatherStrip from "@/components/WeatherStrip";
import { weatherText } from "@/lib/weather";
import { clockIn, sunTimes } from "@/lib/sun";

export const metadata = { title: "Courses · 518 Tee Times" };

const SORTS: { key: Sort; label: string }[] = [
  { key: "recommended", label: "Recommended" },
  { key: "price", label: "Cheapest" },
  { key: "distance", label: "Closest" },
  { key: "weather", label: "Weather" },
];

export default async function Results({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const f = readFilters(params);
  const view = params.view === "map" ? "map" : "list";
  const { results, weatherLoaded, openCount, strip } = await search(f);
  const today = todayIn(f.region.timeZone);
  const w = getWindow(f.window);
  const query = filtersToQuery(f);
  const key = googleKey();
  const sun = sunTimes(f.date, f.origin.lat, f.origin.lng);

  return (
    <>
      {/* The whole search as one tappable bar: tap to change anything. */}
      <Link href={`/?${query}`} className="searchbar">
        <span className="searchbar-text">
          <b>{dayLabel(f.date, today)} · {w.label} <span className="muted">{w.text}</span></b>
          <span>
            {f.players} player{f.players > 1 ? "s" : ""} · from {f.origin.label}
            {f.maxPrice ? ` · under $${f.maxPrice}` : ""}
            {f.holes ? ` · ${f.holes} holes` : ""}
            {f.maxDrive ? ` · within ${f.maxDrive} min` : ""}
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
      {f.window === "twilight" && sun && (
        <p className="small muted">Sunset {clockIn(sun.sunset, f.region.timeZone)}, last light {clockIn(sun.lastLight, f.region.timeZone)}.</p>
      )}

      <div className="bar">
        <nav className="tabs" aria-label="Sort">
          {SORTS.map((s) => (
            <Link key={s.key} href={`/results?${filtersToQuery(f, { sort: s.key === "recommended" ? null : s.key })}${view === "map" ? "&view=map" : ""}`} aria-current={f.sort === s.key}>
              {s.label}
            </Link>
          ))}
        </nav>
        <nav className="toggle" aria-label="View">
          <Link href={`/results?${query}`} aria-current={view === "list"}>List</Link>
          <Link href={`/results?${query}&view=map`} aria-current={view === "map"}>Map</Link>
        </nav>
      </div>

      {openCount > 0 && view === "list" && <WeatherStrip hours={strip} window={w.hours} place={f.origin.label} />}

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
            <Row key={r.course.id} r={r} f={f} query={query} photoKey={i < 5 && r.open ? key : null} />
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

// The top five open courses get a photo (Google charges per photo, so not every row).
function Row({ r, f, query, photoKey }: { r: Result; f: Filters; query: string; photoKey: string | null }) {
  const c = r.course;
  const book = r.open ? bookAction(c) : offSeasonAction(c);
  const p = r.price;
  const players = f.players;
  return (
    <li className={`row${r.open ? "" : " closed"}`}>
      {photoKey && c.placeId && <CoursePhoto apiKey={photoKey} placeId={c.placeId} name={c.name} href={`/course/${c.id}?${query}`} />}
      <div>
        <Link className="row-name" href={`/course/${c.id}?${query}`}>{c.name}</Link>
        <div className="row-meta">{c.city} · {layoutLabel(c)} · {c.access}</div>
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
