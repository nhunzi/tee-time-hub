"use client";

import { useEffect } from "react";

// Keeps the last 5 course pages this phone opened, newest first.
// Stored in the browser only; nothing is sent anywhere.
export const RECENT_KEY = "518-recent";

export default function RememberCourse({ id }: { id: string }) {
  useEffect(() => {
    try {
      const old: string[] = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
      const next = [id, ...old.filter((x) => x !== id)].slice(0, 5);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {}
  }, [id]);
  return null;
}
