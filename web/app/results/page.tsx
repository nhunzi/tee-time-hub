import Link from "next/link";
import PlotMap from "@/components/PlotMap";
import ResultsMap from "@/components/ResultsMap";
import { googleKey } from "@/lib/env";
import { bookAction, layoutLabel } from "@/lib/courses";
import { dayLabel, getWindow, todayIn } from "@/lib/dates";
import { filtersToQuery, readFilters, search, type Result, type Sort } from "@/lib/search";
import { weatherText } from "@/lib/weather";

export const metadata = { title: "Courses · Tee Time Hub" };

const SORTS: { key: Sort; label: string }[] = [
  { key: "recommended", label: "Recommended" },
  { key: "price", label: "Cheapest" },
  { key: "distance", label: "Closest" },
  { key: "weather", label: "Best weather" },
];

export default async function Results({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const f = readFilters(params);
  const view = params.view === "map" ? "map" : "list";
  const { results, weatherLoaded } = await search(f);
  const today = todayIn(f.region.timeZone);
  const w = getWindow(f.window);
  const query = filtersToQuery(f);
  const key = googleKey();

  return (
    <>
      <p className="summary">
        <b>{dayLabel(f.date, today)}</b> · {w.label.toLowerCase()} ({w.text}) · {f.players} player{f.players > 1 ? "s" : ""} · from{" "}
        {f.origin.label}
        {f.maxPrice ? ` · under $${f.maxPrice}` : ""}
        {f.holes ? ` · ${f.holes} holes` : ""}
        {f.maxDrive ? ` · within ${f.maxDrive} min` : ""} · <Link href={`/?${query}`}>Change</Link>
      </p>

      <div className="bar">
        <nav className="tabs" aria-label="Sort">
          {SORTS.map((s) => (
            <Link key={s.key} href={`/results?${filtersToQuery(f, { sort: s.key === "recommended" ? null : s.key })}${view === "map" ? "&view=map" : ""}`} aria-current={f.sort === s.key}>
              {s.label}
            </Link>
          ))}
        </nav>
        <nav className="tabs" aria-label="View">
          <Link href={`/results?${query}`} aria-current={view === "list"}>List</Link>
          <Link href={`/results?${query}&view=map`} aria-current={view === "map"}>Map</Link>
        </nav>
      </div>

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
          {results.map((r) => (
            <Row key={r.course.id} r={r} players={f.players} query={query} />
          ))}
        </ol>
      )}

      <p className="small muted" style={{ marginTop: 14 }}>
        {results.length} courses. Drive times are estimates from straight-line distance.
        {!weatherLoaded && " Weather isn't available for this day yet (the forecast covers about 7 days)."}
      </p>
    </>
  );
}

function Row({ r, players, query }: { r: Result; players: number; query: string }) {
  const c = r.course;
  const book = bookAction(c);
  const p = r.price;
  return (
    <li className="row">
      <div>
        <Link className="row-name" href={`/course/${c.id}?${query}`}>{c.name}</Link>
        <div className="row-meta">{c.city} · {layoutLabel(c)} · {c.access}</div>
        <div className="row-facts">
          <span>{r.drive} min drive</span>
          {r.weather && <span>{weatherText(r.weather)}</span>}
        </div>
        {r.reason && <div className="row-reason">{r.reason}</div>}
      </div>
      <div className="row-side">
        {p.amount != null ? (
          <>
            <div className="price">
              <small>{p.kind === "estimate" ? "about " : "from "}</small>${p.amount}
            </div>
            <div className="price-note">
              {p.kind === "posted" ? `posted rate${players > 1 ? ` · $${p.amount * players} for ${players}` : ""}` : "our estimate"}
            </div>
          </>
        ) : (
          <div className="price-note">Price not collected</div>
        )}
        {book.href ? (
          <a className={`btn${book.kind === "book" ? "" : " alt"}`} href={book.href} target={book.kind === "call" ? undefined : "_blank"} rel="noopener">
            {book.label}
          </a>
        ) : (
          <span className="btn none">{book.label}</span>
        )}
      </div>
    </li>
  );
}
