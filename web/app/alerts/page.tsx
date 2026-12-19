// My alerts: everything a golfer has turned on, with pause and delete, plus sign
// out and "delete my number". This page is the whole account; there's no profile.
import { redirect } from "next/navigation";
import { currentUser, deleteUserByPhone, signOut } from "@/lib/auth";
import { alertsFor, describe, DAYS, minuteText, removeAlert, sendDay, setPaused, SHORT_DAYS, watchFrom, watchTo } from "@/lib/alerts";
import { coursesIn, getCourse } from "@/lib/courses";
import { getRegion } from "@/lib/regions";
import { courseName } from "@/lib/courseName";
import AlertsHub, { type NewAlert } from "@/components/AlertsHub";
import { KINDS, KindIntro } from "@/components/AlertExplain";
import { prettyPhone, smsTestMode, testOutbox } from "@/lib/sms";
import { sampleTeeTimesOn } from "@/lib/sampleTeeTimes";
import { SignInHere, SimulateOpening } from "@/components/AlertsClient";

export const metadata = { title: "Alerts · 518 Tee Times", robots: { index: false } };

async function act(form: FormData) {
  "use server";
  const user = await currentUser();
  if (!user) redirect("/alerts");
  const kind = form.get("kind") === "watch" ? "watch" : "text";
  const id = String(form.get("id") ?? "");
  const what = form.get("do");
  if (what === "pause" || what === "resume") await setPaused(kind, id, user.id, what === "pause");
  if (what === "delete") await removeAlert(kind, id, user.id);
  redirect("/alerts");
}

async function leave(form: FormData) {
  "use server";
  const user = await currentUser();
  if (user && form.get("do") === "delete-me") await deleteUserByPhone(user.phone);
  await signOut();
  redirect("/alerts");
}

const days = (d: number[]) =>
  d.length === 7 ? "Every day" : d.join() === "1,2,3,4,5" ? "Weekdays" : d.join() === "0,6" ? "Weekends" : d.map((x) => SHORT_DAYS[x]).join(", ");

// "/alerts?new=opening&c=a,b&d=6&from=13&to=16&p=2" or "/alerts?new=weekly&day=6&q=...":
// opened from a course page or the results, with a new alert already filled in.
function readStart(sp: Record<string, string | undefined>): NewAlert {
  const n = (v: string | undefined, d: number) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : d);
  if (sp.new === "opening") {
    const courseIds = (sp.c ?? "").split(",").filter((id) => getCourse(id)).slice(0, 10);
    const days = (sp.d ?? "6").split(",").map(Number).filter((d) => d >= 0 && d <= 6);
    return { kind: "opening", input: { courseIds, days: days.length ? days : [6], ...(n(sp.from, 6) <= 6 && n(sp.to, 20) >= 20 ? { from: 8 * 60, to: 10 * 60 } : { from: n(sp.from, 6) * 60, to: n(sp.to, 20) * 60 }), players: n(sp.p, 2) } };
  }
  if (sp.new === "weekly") return { kind: "weekly", day: n(sp.day, 6), query: sp.q ?? "" };
  return null;
}

export default async function Alerts({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  if (!user) {
    return (
      <div className="prose alerts-page">
        <h1>Alerts</h1>
        <p className="al-lede">Texts that help you get a tee time. Two kinds:</p>
        <section className="al-kind-sec">
          <h2>{KINDS.watch.name}</h2>
          <KindIntro kind="watch" />
        </section>
        <section className="al-kind-sec">
          <h2>{KINDS.picks.name}</h2>
          <KindIntro kind="picks" />
        </section>
        <h2 className="al-signin-h">Sign in to set one up</h2>
        <p className="muted">Your mobile number is your account. No password: we text you a code.</p>
        <SignInHere />
      </div>
    );
  }
  const { texts, watches } = await alertsFor(user.id);
  const outbox = await testOutbox(user.phone);
  const region = getRegion(undefined);
  // Courses you can get an opening alert for: the ones that book online.
  const courses = coursesIn(region.key)
    .filter((c) => c.bookingMethod === "online" && c.bookingUrl)
    .map((c) => ({ id: c.id, name: courseName(c.name) }))
    .sort((x, y) => x.name.localeCompare(y.name));
  return (
    <div className="alerts-page">
      <h1>Alerts</h1>
      <p className="al-lede">Texts that help you get a tee time.</p>

      <AlertsHub
        watches={watches.map((w) => ({
          id: w.id,
          courseIds: w.course_ids,
          days: w.play_days,
          from: watchFrom(w),
          to: watchTo(w),
          players: w.players,
          paused: w.paused,
          title: w.course_ids.map((id) => courseName(getCourse(id)?.name ?? id)).join(", "),
          meta: `${days(w.play_days)} · ${minuteText(watchFrom(w))}–${minuteText(watchTo(w))} · ${w.players} player${w.players > 1 ? "s" : ""}`,
        }))}
        picks={texts.map((t) => ({
          id: t.id,
          day: t.play_day,
          query: t.query,
          paused: t.paused,
          title: `${DAYS[t.play_day]} picks`,
          meta: `Texted ${sendDay(t.play_day)} evenings · ${describe(t.query)}`,
          href: `/results?${t.query}`,
        }))}
        courses={courses}
        allCourses={coursesIn(region.key).map((c) => ({ id: c.id, name: courseName(c.name) })).sort((x, y) => x.name.localeCompare(y.name))}
        region={region.key}
        towns={region.origins.map((o) => ({ key: o.key, label: o.label }))}
        start={readStart(sp)}
        act={act}
      />
      {sampleTeeTimesOn() && watches.some((w) => !w.paused) && <SimulateOpening />}

      {smsTestMode() && (
        <section className="al-section">
          <h2>Test outbox</h2>
          <p className="test-note">Test mode (preview only): texts land here instead of your phone, newest first.</p>
          {outbox.length ? (
            outbox.map((m, i) => (
              <div key={i} className="sms-preview">
                {m.body}
              </div>
            ))
          ) : (
            <p className="muted">No texts yet.</p>
          )}
        </section>
      )}

      <section id="account" className="al-section al-account">
        <p className="muted">Signed in as {prettyPhone(user.phone)}</p>
        <form action={leave} className="al-actions">
          <button className="linkish" name="do" value="sign-out">Sign out</button>
        </form>
        <details className="al-delete">
          <summary>Delete my number</summary>
          <p className="small muted">Removes your number and every alert. You can sign up again any time.</p>
          <form action={leave}>
            <button className="btn alt danger" name="do" value="delete-me">Delete everything</button>
          </form>
        </details>
      </section>
    </div>
  );
}
