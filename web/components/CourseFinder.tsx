"use client";
// Go straight to a course by name: type a few letters, tap the match.
import Link from "next/link";
import { useState } from "react";

type Item = { id: string; name: string; city: string };

// Lowercase, no punctuation, so "van patten" finds "Van Patten Golf Club".
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "");

export default function CourseFinder({ courses, query }: { courses: Item[]; query: string }) {
  const [q, setQ] = useState("");
  const words = norm(q).split(" ").filter(Boolean);
  const hits = words.length
    ? courses.filter((c) => words.every((w) => norm(`${c.name} ${c.city}`).includes(w))).slice(0, 6)
    : [];
  return (
    <div className="finder">
      <label htmlFor="finder">Know where you want to play?</label>
      <input
        id="finder"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Find a course by name or town"
        autoComplete="off"
      />
      {words.length > 0 && (
        <ul className="finder-hits">
          {hits.map((c) => (
            <li key={c.id}>
              <Link href={`/course/${c.id}?${query}`}>
                <b>{c.name}</b> <span>{c.city}</span>
              </Link>
            </li>
          ))}
          {hits.length === 0 && <li className="none">No course by that name. Private clubs aren&apos;t listed.</li>}
        </ul>
      )}
    </div>
  );
}
