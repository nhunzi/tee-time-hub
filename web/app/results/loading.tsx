"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { dayLabel, rangeLabel, readRange, todayIn, ANY_TIME } from "@/lib/dates";
import { defaultOrigin, REGIONS } from "@/lib/regions";

// Shown the moment a search runs: the search itself right away (read from the address),
// a line saying what is being checked, and grey cards where the courses will appear.
const Cards = () => (
  <>
    {[0, 1, 2, 3].map((i) => (
      <span className="sk sk-card" key={i} />
    ))}
  </>
);

// Reading the address needs a Suspense boundary; before it resolves, just the cards show.
export default function Loading() {
  return (
    <Suspense fallback={<div className="loading" aria-busy="true"><Cards /></div>}>
      <Summary />
    </Suspense>
  );
}

function Summary() {
  const q = useSearchParams();
  const region = REGIONS.find((r) => r.key === q.get("r")) ?? REGIONS[0];
  const today = todayIn(region.timeZone);
  const date = q.get("d") ?? today;
  const range = readRange(q.get("t") ?? undefined) ?? ANY_TIME;
  const players = Number(q.get("p") ?? 2);
  const from = q.get("lat") ? "your location" : region.origins.find((o) => o.key === q.get("o"))?.label ?? defaultOrigin(region).label;
  return (
    <div className="loading" aria-busy="true">
      <div className="searchbar">
        <span className="searchbar-text">
          <b>{dayLabel(date, today)} · {rangeLabel(range).label}</b>
          <span>{players} player{players > 1 ? "s" : ""} · from {from}</span>
        </span>
      </div>
      <p className="loading-note">Checking prices and weather…</p>
      <Cards />
    </div>
  );
}
