import SearchForm, { type FormState } from "@/components/SearchForm";
import { coursesIn } from "@/lib/courses";
import { todayIn } from "@/lib/dates";
import { REGIONS } from "@/lib/regions";
import { readFilters } from "@/lib/search";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = readFilters(await searchParams);
  const todays = Object.fromEntries(REGIONS.map((r) => [r.key, todayIn(r.timeZone)]));
  const initial: FormState = {
    region: f.region.key,
    origin: f.origin.key,
    lat: f.origin.key === "here" ? f.origin.lat : null,
    lng: f.origin.key === "here" ? f.origin.lng : null,
    date: f.date,
    windows: f.windows,
    players: f.players,
    maxPrice: f.maxPrice,
    holes: f.holes,
    maxDrive: f.maxDrive,
    level: f.level,
    sort: f.sort,
  };
  return (
    <>
      <h1>Where should we play?</h1>
      <p className="lede">Every public course in the Capital Region, with price, drive and weather for your tee time.</p>
      <SearchForm
        initial={initial}
        todays={todays}
        courses={coursesIn(f.region.key).map((c) => ({ id: c.id, name: c.name, city: c.city })).sort((a, b) => a.name.localeCompare(b.name))}
      />
    </>
  );
}
