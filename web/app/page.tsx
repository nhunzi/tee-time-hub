import SearchForm, { type FormState } from "@/components/SearchForm";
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
    window: f.window,
    players: f.players,
    maxPrice: f.maxPrice,
    holes: f.holes,
    maxDrive: f.maxDrive,
    sort: f.sort,
  };
  return (
    <>
      <h1>Where should we play?</h1>
      <p className="lede">Public courses in the Phoenix metro and New York&apos;s Capital Region, with price, drive and weather for your tee time.</p>
      <SearchForm initial={initial} todays={todays} />
    </>
  );
}
