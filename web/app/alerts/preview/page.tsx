// What the weekly text and email look like for a search. Not in Production.
import { notFound } from "next/navigation";
import { buildDigest, cleanQuery, digestEmail, digestText, siteUrl } from "@/lib/alerts";
import { gsmSafe } from "@/lib/sms";
import { readFilters } from "@/lib/search";

export const metadata = { robots: { index: false } };

export default async function Preview({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const p = await searchParams;
  const f = readFilters(p);
  const query = cleanQuery(new URLSearchParams(p).toString());
  const site = siteUrl();
  const d = await buildDigest(query, f.date, site);
  const m = digestEmail(d, { id: "00000000-0000-0000-0000-000000000000", query }, site);
  const text = gsmSafe(digestText(d, { slug: "k3Fq9Lx", query }, site));
  return (
    <div>
      <p className="small muted">Text ({text.length} characters, {text.length <= 160 ? 1 : Math.ceil(text.length / 153)} segment{text.length > 160 ? "s" : ""})</p>
      <div className="sms-preview">{text}</div>
      <p className="small muted">Subject: {m.subject}</p>
      <iframe title="Email preview" srcDoc={m.html} style={{ width: "100%", height: 900, border: "1px solid var(--rule)", borderRadius: 10 }} />
    </div>
  );
}
