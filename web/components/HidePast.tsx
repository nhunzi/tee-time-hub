"use client";
// Hides tee times that have passed while the page stays open (or comes back from
// the phone's back/forward cache). The server already leaves out past times when
// it builds the page; this covers the minutes after. Marked with data-start="YYYY-MM-DDTHH:MM".
import { useEffect } from "react";

export default function HidePast({ timeZone }: { timeZone: string }) {
  useEffect(() => {
    const run = () => {
      const p = Object.fromEntries(
        new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
          .formatToParts(new Date())
          .map((x) => [x.type, x.value])
      );
      const now = `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
      document.querySelectorAll<HTMLElement>("[data-start]").forEach((el) => {
        if ((el.dataset.start ?? "") <= now) el.hidden = true;
      });
    };
    run();
    const id = setInterval(run, 30000);
    window.addEventListener("pageshow", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(id);
      window.removeEventListener("pageshow", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [timeZone]);
  return null;
}
