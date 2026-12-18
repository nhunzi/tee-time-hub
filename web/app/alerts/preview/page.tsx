// What the weekly text and an opening alert look like for a search. Not in Production.
import { notFound } from "next/navigation";
import { buildDigest, cleanQuery, digestText, siteUrl, watchText } from "@/lib/alerts";
import { getCourse } from "@/lib/courses";
import { readFilters } from "@/lib/search";
import { gsmSafe } from "@/lib/sms";

export const metadata = { robots: { index: false } };

function Bubble({ label, text }: { label: string; text: string }) {
  const segs = text.length <= 160 ? 1 : Math.ceil(text.length / 153);
  return (
    <>
      <p className="small muted">{label} ({text.length} characters, {segs} segment{segs > 1 ? "s" : ""})</p>
      <div className="sms-preview">{text}</div>
    </>
  );
}

export default async function Preview({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const p = await searchParams;
  const f = readFilters(p);
  const query = cleanQuery(new URLSearchParams(p).toString());
  const site = siteUrl();
  const d = await buildDigest(query, f.date);
  const eagle = getCourse("eagle-crest-golf-club")!;
  return (
    <div>
      <Bubble label="Weekly text" text={gsmSafe(digestText(d, { slug: "k3Fq9Lx", query }, site))} />
      <Bubble label="Opening alert" text={gsmSafe(watchText([{ slug: "Qm4tR8wz", course: eagle, date: f.date, time: "08:10", spots: 2 }], f.players, site))} />
    </div>
  );
}
