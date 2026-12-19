import SearchForm, { type FormState } from "@/components/SearchForm";
import { coursesIn } from "@/lib/courses";
import { todayIn } from "@/lib/dates";
import { REGIONS } from "@/lib/regions";
import { readFilters, START_COOKIE } from "@/lib/search";
import { cookies } from "next/headers";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = readFilters(await searchParams, (await cookies()).get(START_COOKIE)?.value);
  const todays = Object.fromEntries(REGIONS.map((r) => [r.key, todayIn(r.timeZone)]));
  const initial: FormState = {
    region: f.region.key,
    origin: f.origin?.key ?? "",
    lat: f.origin?.key === "here" ? f.origin.lat : null,
    lng: f.origin?.key === "here" ? f.origin.lng : null,
    date: f.date,
    range: f.range,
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
