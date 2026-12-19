"use client";
// The Alerts page body for a signed-in golfer: make new alerts, and edit, pause or
// delete the ones they have. Pause and delete are plain forms posting to the page's
// server action; making and editing use the same forms as the rest of the site.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { KINDS, KindIntro } from "./AlertExplain";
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

  // Each kind gets its own section: what it does, the text you'd get, your alerts, a button.
  // A form opens inside its section, in place of the button (new) or the row (edit).
  return (
    <>
      <section className="al-kind-sec" id="tee-time-alerts">
        <h2>{KINDS.watch.name}</h2>
        <KindIntro kind="watch" />
        {watches.length > 0 && (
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
        )}
        {open === "new-opening" ? (
          <OpeningAlertForm courses={courses} suggested={blankOpening.courseIds} initial={blankOpening} onSaved={saved} onCancel={close} />
        ) : (
          <button className="btn al-cta" type="button" onClick={() => setOpen("new-opening")}>
            {watches.length ? "Watch another tee time" : KINDS.watch.button}
          </button>
        )}
      </section>

      <section className="al-kind-sec" id="weekly-picks">
        <h2>{KINDS.picks.name}</h2>
        <KindIntro kind="picks" />
        {picks.length > 0 && (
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
        )}
        {open === "new-weekly" ? (
          <WeeklyPicksForm
            region={region}
            towns={towns}
            courses={allCourses}
            initialDay={start?.kind === "weekly" ? start.day : 6}
            initialQuery={start?.kind === "weekly" ? start.query : ""}
            onSaved={saved}
            onCancel={close}
          />
        ) : (
          <button className="btn alt al-cta" type="button" onClick={() => setOpen("new-weekly")}>
            {picks.length ? "Add another day" : KINDS.picks.button}
          </button>
        )}
      </section>
    </>
  );
}
