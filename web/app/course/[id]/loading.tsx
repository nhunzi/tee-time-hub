"use client";

import { useParams } from "next/navigation";
import { useCourseNames } from "@/components/CourseNames";

// Shown the moment a course is tapped: its name and town right away,
// grey blocks for what is still loading (photos, weather).
export default function Loading() {
  const { id } = useParams<{ id: string }>();
  const c = useCourseNames()[id];
  return (
    <div className="course loading" aria-busy="true">
      <span className="back">← All courses</span>
      <span className="sk sk-photo" />
      <header className="c-head">
        {c ? <h1>{c.name}</h1> : <span className="sk sk-title" />}
        {c ? <p className="c-sub">{c.city}</p> : <span className="sk sk-line short" />}
      </header>
      <p className="loading-note">Getting the forecast…</p>
      <span className="sk sk-line" />
      <span className="sk sk-line short" />
      <span className="sk sk-card" />
    </div>
  );
}
