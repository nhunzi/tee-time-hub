"use client";
// Tee time range: two handles on one track, whole hours from 6am to 8pm.
// The chosen range is written in bold above the track. onCommit fires when a
// handle is let go, so dragging never reloads anything mid-drag.
import { useEffect, useState } from "react";
import { DAY_END, DAY_START, rangeLabel, type Range } from "@/lib/dates";

const hourText = (h: number) => (h === 12 ? "Noon" : h > 12 ? `${h - 12}pm` : `${h}am`);

export default function RangeSlider({ value, onCommit, id = "tee" }: { value: Range; onCommit: (r: Range) => void; id?: string }) {
  const [r, setR] = useState(value);
  useEffect(() => setR(value), [value.from, value.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const span = DAY_END - DAY_START;
  const pct = (h: number) => ((h - DAY_START) / span) * 100;
  const commit = () => {
    if (r.from !== value.from || r.to !== value.to) onCommit(r);
  };

  return (
    <div className="range">
      <output className="range-out" htmlFor={`${id}-from ${id}-to`}>
        {rangeLabel(r).label}
      </output>
      <div className="range-track">
        <span className="range-fill" style={{ left: `${pct(r.from)}%`, right: `${100 - pct(r.to)}%` }} />
        <input
          id={`${id}-from`}
          type="range"
          min={DAY_START}
          max={DAY_END}
          step={1}
          value={r.from}
          aria-label="Earliest tee time"
          aria-valuetext={hourText(r.from)}
          onChange={(e) => setR({ from: Math.min(Number(e.target.value), r.to - 1), to: r.to })}
          onPointerUp={commit}
          onKeyUp={commit}
          onTouchEnd={commit}
        />
        <input
          id={`${id}-to`}
          type="range"
          min={DAY_START}
          max={DAY_END}
          step={1}
          value={r.to}
          aria-label="Latest tee time"
          aria-valuetext={hourText(r.to)}
          onChange={(e) => setR({ from: r.from, to: Math.max(Number(e.target.value), r.from + 1) })}
          onPointerUp={commit}
          onKeyUp={commit}
          onTouchEnd={commit}
        />
      </div>
      <div className="range-ends" aria-hidden="true">
        <span>6am</span>
        <span>Noon</span>
        <span>8pm</span>
      </div>
    </div>
  );
}
