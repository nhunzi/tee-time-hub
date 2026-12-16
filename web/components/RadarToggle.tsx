"use client";
// Radar, introduced: a heading, a one-line answer from the forecast, and a button
// that loads the map only when asked (the map is a paid Google load).
import { useState } from "react";
import RadarMap from "./RadarMap";

type Props = React.ComponentProps<typeof RadarMap> & { otherDay?: boolean; later?: { label: string; rain: number } };

// One line from the same forecast the page uses, so the two never disagree.
// It names the hours it covers ("through 4pm") instead of claiming a full 18 hours,
// and mentions rain that the forecast shows after the radar window ends.
type Later = { label: string; rain: number };
export function radarGist(frames: Props["frames"], later?: Later): string {
  const ahead = frames.filter((f) => f.kind === "forecast" && f.rain !== undefined);
  if (!ahead.length) return "Watch rain move toward the course over the next few hours.";
  const wet = ahead.filter((f) => (f.rain ?? 0) >= 20);
  if (wet.length) {
    const peak = Math.max(...wet.map((f) => f.rain ?? 0));
    return `${peak >= 50 ? "Rain likely" : "A chance of rain"} near the course from ${wet[0].label} (up to ${peak}%).`;
  }
  const dry = `No rain expected through ${ahead[ahead.length - 1].label}.`;
  return later ? `${dry} After that, ${later.rain}% chance of rain at ${later.label}.` : dry;
}

export default function RadarToggle(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <section className="radar-sec">
      <h3 className="mini-head">Rain radar</h3>
      <p className="radar-gist">{props.otherDay ? "Radar covers today and tonight only." : radarGist(props.frames, props.later)}</p>
      {!open ? (
        <button type="button" className="radar-open" onClick={() => setOpen(true)}>
          <b>Open radar map</b>
        </button>
      ) : (
        <>
          <RadarMap apiKey={props.apiKey} lat={props.lat} lng={props.lng} name={props.name} frames={props.frames} />
          <button type="button" className="fold" onClick={() => setOpen(false)}>
            Hide radar
          </button>
        </>
      )}
    </section>
  );
}
