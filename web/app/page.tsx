import SearchForm, { type FormState } from "@/components/SearchForm";
import { coursesIn } from "@/lib/courses";
import { hourIn, todayIn, type Range } from "@/lib/dates";
import { REGIONS } from "@/lib/regions";
import { readFilters, START_COOKIE } from "@/lib/search";
import { cookies } from "next/headers";

// The tee time the search starts at when none is picked yet: 8am to noon, a normal
// window to look in. Later on today that window has passed, so it starts at the next
// hour and runs to 8pm instead.
function startRange(date: string, today: string, hour: number): Range {
  if (date === today && hour >= 10) {
    const from = Math.min(Math.ceil(hour), 18);
    return { from, to: 20 };
  }
  return { from: 8, to: 12 };
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const f = readFilters(sp, (await cookies()).get(START_COOKIE)?.value);
  const todays = Object.fromEntries(REGIONS.map((r) => [r.key, todayIn(r.timeZone)]));
  const initial: FormState = {
    region: f.region.key,
    origin: f.origin?.key ?? "",
    lat: f.origin?.key === "here" ? f.origin.lat : null,
    lng: f.origin?.key === "here" ? f.origin.lng : null,
    date: f.date,
    range: sp.t ? f.range : startRange(f.date, todayIn(f.region.timeZone), hourIn(f.region.timeZone)),
    players: f.players,
    maxPrice: f.maxPrice,
    holes: f.holes,
    maxDrive: f.maxDrive,
    level: f.level,
    sort: f.sort,
  };
  return (
    <>
      <h1 className="home-title">Where should we play?</h1>
      <p className="lede">Every public course nearby, compared on price, tee times and weather.</p>
      <SearchForm
        initial={initial}
        todays={todays}
        courses={coursesIn(f.region.key).map((c) => ({ id: c.id, name: c.name, city: c.city, lat: c.lat, lng: c.lng })).sort((a, b) => a.name.localeCompare(b.name))}
      />
    </>
  );
}
