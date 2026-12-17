// Stopping takes a tap on a button (not just opening the link), because some mail
// apps open links on their own to scan them.
import Link from "next/link";
import { redirect } from "next/navigation";
import { deleteAlert, getAlert, DAYS } from "@/lib/alerts";

export const metadata = { title: "Stop emails · 518 Tee Times", robots: { index: false } };

async function stop(form: FormData) {
  "use server";
  const id = String(form.get("t") ?? "");
  await deleteAlert(id);
  redirect("/alerts/stop?done=1");
}

export default async function Stop({ searchParams }: { searchParams: Promise<{ t?: string; done?: string }> }) {
  const { t, done } = await searchParams;
  if (done) {
    return (
      <div className="prose alert-page">
        <h1>Stopped</h1>
        <p>You won&apos;t get these emails again, and your email address has been deleted.</p>
        <p><Link href="/">Search courses</Link></p>
      </div>
    );
  }
  const a = t ? await getAlert(t) : null;
  return (
    <div className="prose alert-page">
      {a ? (
        <>
          <h1>Stop {DAYS[a.play_day]} picks?</h1>
          <p>We&apos;ll delete your email address and stop sending them.</p>
          <form action={stop}>
            <input type="hidden" name="t" value={a.id} />
            <button className="btn" type="submit">Stop emails</button>
          </form>
        </>
      ) : (
        <>
          <h1>Already stopped</h1>
          <p>There are no emails set up for this link.</p>
        </>
      )}
      <p><Link href="/">Search courses</Link></p>
    </div>
  );
}
