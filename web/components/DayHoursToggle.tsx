"use client";
// Phone: tapping the day you're already on opens (or closes) that day's hourly
// weather under the tabs, instead of reloading the same page.
import { useEffect } from "react";

export default function DayHoursToggle() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const tab = (e.target as HTMLElement).closest<HTMLAnchorElement>('.tabs.days a[aria-current="true"]');
      const hours = document.getElementById("day-hours");
      if (!tab || !hours || window.matchMedia("(min-width: 960px)").matches) return; // desktop has the sidebar
      e.preventDefault();
      const open = hours.classList.toggle("open");
      tab.classList.toggle("open", open);
      tab.setAttribute("aria-expanded", String(open));
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
