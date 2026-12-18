// My alerts: everything a golfer has turned on, with pause and delete, plus sign
// out and "delete my number". This page is the whole account; there's no profile.
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, deleteUserByPhone, signOut } from "@/lib/auth";
import { alertsFor, describe, DAYS, hourText, removeAlert, sendDay, setPaused, SHORT_DAYS } from "@/lib/alerts";
import { getCourse } from "@/lib/courses";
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

function Actions({ kind, id, paused }: { kind: "text" | "watch"; id: string; paused: boolean }) {
  return (
    <form action={act} className="al-actions">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <button className="linkish" name="do" value={paused ? "resume" : "pause"}>{paused ? "Resume" : "Pause"}</button>
      <button className="linkish danger" name="do" value="delete">Delete</button>
    </form>
  );
}

const days = (d: number[]) =>
  d.length === 7 ? "Every day" : d.join() === "1,2,3,4,5" ? "Weekdays" : d.join() === "0,6" ? "Weekends" : d.map((x) => SHORT_DAYS[x]).join(", ");

export default async function Alerts() {
  const user = await currentUser();
  if (!user) {
    return (
      <div className="prose alerts-page">
        <h1>Alerts</h1>
        <p>Get a text the moment a tee time opens at the courses you pick, or every week with the best places to play.</p>
        <p className="muted">Sign in with your mobile number. No password: we text you a code.</p>
        <SignInHere />
      </div>
    );
  }
  const { texts, watches } = await alertsFor(user.id);
  const outbox = await testOutbox(user.phone);
  return (
    <div className="alerts-page">
      <h1>Alerts</h1>

      <section className="al-section">
        <h2>Tee time alerts</h2>
        {watches.length ? (
          <ul className="al-list">
            {watches.map((w) => (
              <li key={w.id} className={w.paused ? "paused" : ""}>
                <b>{w.course_ids.map((id) => getCourse(id)?.name.replace(/\s*\(.*?\)/g, "") ?? id).join(", ")}</b>
                <span className="al-meta">
                  {days(w.play_days)} · {hourText(w.hour_from)}–{hourText(w.hour_to)} · {w.players} player{w.players > 1 ? "s" : ""}
                  {w.paused && <> · <em>Paused</em></>}
                </span>
                <Actions kind="watch" id={w.id} paused={w.paused} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">None yet. Open a course and tap <b>Watch for openings</b> under its tee times.</p>
        )}
        {sampleTeeTimesOn() && watches.some((w) => !w.paused) && <SimulateOpening />}
      </section>

      <section className="al-section">
        <h2>Weekly texts</h2>
        {texts.length ? (
          <ul className="al-list">
            {texts.map((t) => (
              <li key={t.id} className={t.paused ? "paused" : ""}>
                <b>Your {DAYS[t.play_day]} text</b>
                <span className="al-meta">
                  {sendDay(t.play_day)} evenings · {describe(t.query)}
                  {t.paused && <> · <em>Paused</em></>}
                </span>
                <span className="al-meta">
                  <Link href={`/results?${t.query}`}>See this search</Link>. To change it, search again and tap Text me {DAYS[t.play_day]} picks.
                </span>
                <Actions kind="text" id={t.id} paused={t.paused} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">None yet. Search a day, then tap <b>Text me Saturday picks</b> (or your day) under the results.</p>
        )}
      </section>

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
