"use client";
// The Alerts page body for a signed-in golfer: make new alerts, and edit, pause or
// delete the ones they have. Pause and delete are plain forms posting to the page's
// server action; making and editing use the same forms as the rest of the site.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { OpeningAlertForm, WeeklyPicksForm, type OpeningInput, type Option, type Town } from "./AlertForms";

export type WatchRow = OpeningInput & { id: string; paused: boolean; title: string; meta: string };
export type PicksRow = { id: string; day: number; query: string; paused: boolean; title: string; meta: string; href: string };
export type NewAlert = { kind: "opening"; input: OpeningInput } | { kind: "weekly"; day: number; query: string } | null;

type Act = (form: FormData) => Promise<void>;

function Actions({ act, kind, id, paused, onEdit }: { act: Act; kind: "text" | "watch"; id: string; paused: boolean; onEdit: () => void }) {
  return (
    <form action={act} className="al-actions">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <button type="button" className="linkish" onClick={onEdit}>Edit</button>
      <button className="linkish" name="do" value={paused ? "resume" : "pause"}>{paused ? "Resume" : "Pause"}</button>
      <button className="linkish danger" name="do" value="delete">Delete</button>
    </form>
  );
}

export default function AlertsHub({
  watches,
  picks,
  courses,
  allCourses,
  region,
  towns,
  start,
  act,
}: {
  watches: WatchRow[];
  picks: PicksRow[];
  courses: Option[];
  allCourses: Option[]; // every public course, for weekly picks
  region: string;
  towns: Town[];
  start: NewAlert; // opened from a course page or results: a new alert, filled in
  act: Act;
}) {
  const router = useRouter();
  // Which form is open: "new-opening", "new-weekly", or the id of the alert being edited.
  const [open, setOpen] = useState<string | null>(start ? `new-${start.kind}` : null);
  const close = () => setOpen(null);
  const saved = () => {
    setOpen(null);
    router.replace("/alerts", { scroll: false });
    router.refresh();
  };
  const blankOpening: OpeningInput = start?.kind === "opening" ? start.input : { courseIds: [], days: [6], from: 7 * 60, to: 10 * 60, players: 2 };
  const firstTime = !watches.length && !picks.length;

  return (
    <>
      {open === "new-opening" && (
        <OpeningAlertForm courses={courses} suggested={blankOpening.courseIds} initial={blankOpening} onSaved={saved} onCancel={close} />
      )}
      {open === "new-weekly" && (
        <WeeklyPicksForm
          region={region}
          towns={towns}
          courses={allCourses}
          initialDay={start?.kind === "weekly" ? start.day : 6}
          initialQuery={start?.kind === "weekly" ? start.query : ""}
          onSaved={saved}
          onCancel={close}
        />
      )}

      {firstTime && !open ? (
        <div className="al-start">
          <div className="al-kind">
            <b>Opening alerts</b>
            <p>Pick courses, days and a time. We text you the moment a tee time opens.</p>
            <button className="btn" type="button" onClick={() => setOpen("new-opening")}>New opening alert</button>
          </div>
          <div className="al-kind">
            <b>Weekly picks</b>
            <p>Pick the day you play. Two days before, we text you the 3 best places to play.</p>
            <button className="btn alt" type="button" onClick={() => setOpen("new-weekly")}>New weekly picks</button>
          </div>
        </div>
      ) : (
        !firstTime && (
          <>
            <section className="al-section">
              <div className="al-head">
                <h2>Opening alerts</h2>
                {open !== "new-opening" && <button type="button" className="linkish" onClick={() => setOpen("new-opening")}>+ New</button>}
              </div>
              {watches.length ? (
                <ul className="al-list">
                  {watches.map((w) => (
                    <li key={w.id} id={`w-${w.id}`} className={w.paused ? "paused" : ""}>
                      {open === w.id ? (
                        <OpeningAlertForm courses={courses} suggested={[]} initial={w} id={w.id} onSaved={saved} onCancel={close} />
                      ) : (
                        <>
                          <b>{w.title}</b>
                          <span className="al-meta">{w.meta}{w.paused && <> · <em>Paused</em></>}</span>
                          <Actions act={act} kind="watch" id={w.id} paused={w.paused} onEdit={() => setOpen(w.id)} />
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">None yet. We text you the moment a tee time opens at the courses you pick.</p>
              )}
            </section>

            <section className="al-section">
              <div className="al-head">
                <h2>Weekly picks</h2>
                {open !== "new-weekly" && <button type="button" className="linkish" onClick={() => setOpen("new-weekly")}>+ New</button>}
              </div>
              {picks.length ? (
                <ul className="al-list">
                  {picks.map((t) => (
                    <li key={t.id} className={t.paused ? "paused" : ""}>
                      {open === t.id ? (
                        <WeeklyPicksForm region={region} towns={towns} courses={allCourses} initialDay={t.day} initialQuery={t.query} id={t.id} onSaved={saved} onCancel={close} />
                      ) : (
                        <>
                          <b>{t.title}</b>
                          <span className="al-meta">
                            {t.meta}{t.paused && <> · <em>Paused</em></>} · <a href={t.href}>See this search</a>
                          </span>
                          <Actions act={act} kind="text" id={t.id} paused={t.paused} onEdit={() => setOpen(t.id)} />
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">None yet. Two days before the day you play, we text you the 3 best places to play.</p>
              )}
            </section>
          </>
        )
      )}
    </>
  );
}
