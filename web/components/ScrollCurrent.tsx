"use client";

import { useEffect } from "react";

// Slides a sideways-scrolling row (like the day tabs) so the selected item is in view.
// Moves only the row, never the page.
export default function ScrollCurrent({ selector }: { selector: string }) {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(selector);
    const row = el?.parentElement;
    if (!el || !row) return;
    const left = el.offsetLeft - row.offsetLeft;
    if (left + el.offsetWidth > row.scrollLeft + row.clientWidth || left < row.scrollLeft) {
      row.scrollLeft = left - (row.clientWidth - el.offsetWidth) / 2;
    }
  }, [selector]);
  return null;
}
