import Link from "next/link";
import { confirmAlert, DAYS, describe, sendDay } from "@/lib/alerts";

export const metadata = { title: "Weekly picks · 518 Tee Times", robots: { index: false } };

export default async function Confirm({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const a = t ? await confirmAlert(t) : null;
  return (
    <div className="prose alert-page">
      {a ? (
        <>
          <h1>You&apos;re set</h1>
          <p>
            Every {sendDay(a.play_day)} evening you&apos;ll get the best places to play that {DAYS[a.play_day]}, with prices, drive times and the forecast.
          </p>
          <p className="muted">{describe(a.query)}</p>
          <p className="small muted">Off season, nothing is sent until courses open. Every email has a link to stop them.</p>
        </>
      ) : (
        <>
          <h1>That link didn&apos;t work</h1>
          <p>It may have expired or been stopped already. You can sign up again from any search.</p>
        </>
      )}
      <p><Link href="/">Search courses</Link></p>
    </div>
  );
}
