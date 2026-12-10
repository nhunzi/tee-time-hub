"use client";
// Radar, introduced: a heading, a one-line answer from the forecast, and a button
// that loads the map only when asked (the map is a paid Google load).
import { useState } from "react";
import RadarMap from "./RadarMap";

type Props = React.ComponentProps<typeof RadarMap>;

// "No rain near the course in the next 18 hours", or when it starts.
export function radarGist(frames: Props["frames"]): string {
  const wet = frames.filter((f) => f.kind === "forecast" && (f.rain ?? 0) >= 30);
  const known = frames.some((f) => f.rain !== undefined);
  if (!known) return "Watch rain move toward the course over the next 18 hours.";
  if (wet.length === 0) return "No rain expected near the course for the next 18 hours.";
  const peak = Math.max(...wet.map((f) => f.rain ?? 0));
  return `Rain likely near the course from ${wet[0].label} (up to ${peak}%).`;
}

export default function RadarToggle(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <section className="radar-sec">
      <h3 className="mini-head">Rain radar</h3>
      <p className="radar-gist">{radarGist(props.frames)}</p>
      {!open ? (
        <button type="button" className="radar-open" onClick={() => setOpen(true)}>
          <b>Open radar map</b>
          <span>Now, then hour by hour · press ▶&#xFE0E; to watch it move</span>
        </button>
      ) : (
        <>
          <RadarMap {...props} />
          <button type="button" className="fold" onClick={() => setOpen(false)}>
            Hide radar
          </button>
        </>
      )}
    </section>
  );
}
