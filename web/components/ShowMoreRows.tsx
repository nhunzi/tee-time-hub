"use client";
// Results show the first 10 courses; this button reveals 10 more at a time.
// Hidden rows load nothing (photos and ratings wait until a row is on screen).
import { useState } from "react";

export default function ShowMoreRows({ total, first }: { total: number; first: number }) {
  const [shown, setShown] = useState(first);
  if (shown >= total) return null;
  const next = Math.min(10, total - shown);
  return (
    <button
      type="button"
      className="show-more"
      onClick={() => {
        const rows = document.querySelectorAll<HTMLElement>(".rows > li.row-more");
        rows.forEach((li, i) => {
          if (i < next) li.classList.remove("row-more");
        });
        setShown(shown + next);
      }}
    >
      Show {next} more course{next === 1 ? "" : "s"} <span>· {total - shown} left</span>
    </button>
  );
}
