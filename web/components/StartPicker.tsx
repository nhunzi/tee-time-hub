"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Origin } from "@/lib/regions";
import { saveStart } from "./startCookie";

// "Drive time: set your start" for pages opened without one (a shared course link).
// Saves the start on this device, then reloads the page's data with drive times.
export default function StartPicker({ towns, label = "Drive time" }: { towns: Origin[]; label?: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");

  function locate() {
    if (!navigator.geolocation) return setNote("This browser can't share your location. Pick a town.");
    setNote("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        saveStart({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setNote("");
        router.refresh();
      },
      () => setNote("No location shared. Pick a town instead.")
    );
  }

  return (
    <span className="start-picker">
      <span className="start-label">{label}:</span>{" "}
      <button type="button" className="linkish" onClick={locate}>use my location</button>
      <span className="start-or"> or </span>
      <select
        aria-label="Start from a town"
        defaultValue=""
        onChange={(e) => {
          if (!e.target.value) return;
          saveStart(e.target.value);
          router.refresh();
        }}
      >
        <option value="">pick a town</option>
        {towns.map((t) => (
          <option key={t.key} value={t.key}>{t.label}</option>
        ))}
      </select>
      {note && <span className="start-note"> {note}</span>}
    </span>
  );
}
