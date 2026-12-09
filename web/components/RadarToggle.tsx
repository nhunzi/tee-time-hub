"use client";
// Radar stays folded away until asked for; the map only loads when opened.
import { useState } from "react";
import RadarMap from "./RadarMap";

export default function RadarToggle(props: React.ComponentProps<typeof RadarMap>) {
  const [open, setOpen] = useState(false);
  return (
    <div className="radar-toggle">
      <button type="button" className="fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide radar" : "Show radar"}
      </button>
      {open && <RadarMap {...props} />}
    </div>
  );
}
