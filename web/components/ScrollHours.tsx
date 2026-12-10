"use client";
// Hourly weather rows start at 6am. When you searched later hours, scroll each row so
// those hours are in view, the first time the row is shown (on load, when a folded
// weather box opens, or when the Weather tab is picked).
import { useEffect } from "react";

function scrollToSearched(row: HTMLElement) {
  const first = row.querySelector<HTMLElement>(".hr.in");
  if (!first) return;
  const offset = first.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
  row.scrollLeft = Math.max(0, offset - 8);
}

export default function ScrollHours() {
  useEffect(() => {
    const done = new WeakSet<Element>();
    // A row has no width while folded or on a hidden tab; scroll it once it gets one.
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        if (e.contentRect.width > 0 && !done.has(e.target)) {
          done.add(e.target);
          scrollToSearched(e.target as HTMLElement);
        }
      }
    });
    document.querySelectorAll(".hourly").forEach((row) => ro.observe(row));
    return () => ro.disconnect();
  }, []);
  return null;
}
