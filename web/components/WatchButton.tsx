"use client";
// Opening alert on a course page, under the tee times. Opens the same form as the
// Alerts page, filled in with this course, its neighbours and the day and time
// being looked at. If the golfer already has an alert here, it says so first.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { OpeningAlertForm, type Option } from "./AlertForms";

// The alert's starting window. The page's "any time" (6am to 8pm) is too wide for an
// alert, so it starts at 8 to 10am instead; a window narrowed on the page is kept.
const ANY = { from: 6, to: 20 };
const DEFAULT_WINDOW = { from: 8 * 60, to: 10 * 60 };
function startWindow(from: number, to: number) {
  return from <= ANY.from && to >= ANY.to ? DEFAULT_WINDOW : { from: from * 60, to: to * 60 };
}

type Props = {
  course: Option;
  nearby: Option[];
  courses: Option[]; // every course that can be watched, for the form's search box
  watching: { id: string; meta: string }[]; // this golfer's alerts that include this course
  day: number;
  from: number; // hours, from the page's time slider
  to: number;
  players: number;
};

export default function WatchButton({ course, nearby, courses, watching, day, from, to, players }: Props) {
  // Links elsewhere ("Text me if one opens") point at #watch: open the form and bring it into view.
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const check = () => {
      if (window.location.hash === "#watch") {
        setOpen(true);
        requestAnimationFrame(() => ref.current?.scrollIntoView({ block: "start" }));
      }
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);

  let body;
  if (saved) {
    body = (
      <div className="alert-box done watch" role="status">
        <b>Alert on</b>
        <p>
          We&apos;ll text you the moment a time opens. Change it in <Link href="/alerts">Alerts</Link>.
        </p>
      </div>
    );
  } else if (open) {
    body = (
      <OpeningAlertForm
        courses={courses}
        suggested={[course.id, ...nearby.map((n) => n.id)]}
        initial={{ courseIds: [course.id], days: [day], ...startWindow(from, to), players }}
        onSaved={() => setSaved(true)}
        onCancel={() => setOpen(false)}
      />
    );
  } else if (watching.length) {
    body = (
      <div className="watch-bar on">
        <span>
          <b>Alert on</b> for {course.name}: {watching[0].meta}
          {watching.length > 1 && ` (+${watching.length - 1} more)`}. <Link href={`/alerts#w-${watching[0].id}`}>Edit in Alerts</Link>
        </span>
        <button type="button" className="btn alt watch-open" onClick={() => setOpen(true)}>
          Add another
        </button>
      </div>
    );
  } else {
    body = (
      <div className="watch-bar">
        <span>Time you want isn&apos;t here? Get a <b>tee time alert</b>: we text you the second one opens.</span>
        <button type="button" className="btn alt watch-open" onClick={() => setOpen(true)}>
          Watch a tee time
        </button>
      </div>
    );
  }
  return (
    <div id="watch" ref={ref} className="watch-wrap">
      {body}
    </div>
  );
}
