// How hard a course plays, in plain words, from its official Slope Rating.
// Slope runs 55-155; 113 is the USGA's "average course". We read it from the
// men's middle tee (the set most golfers play) of the first rated layout;
// a tee needs both a course rating and a slope to count.
// Executive and par-3 courses count as beginner-friendly even without a rating.
import type { Course, Tee } from "./courses.ts";

export type Level = "beginner" | "average" | "challenging" | "hard";

export const LEVELS: Record<Level, { label: string; plain: string }> = {
  beginner: { label: "Beginner-friendly", plain: "Shorter and more forgiving than most" },
  average: { label: "Average difficulty", plain: "About as hard as a typical course" },
  challenging: { label: "Challenging", plain: "Harder than a typical course" },
  hard: { label: "Hard", plain: "One of the tougher tests around" },
};

export function levelOfSlope(slope: number): Level {
  if (slope < 110) return "beginner";
  if (slope < 125) return "average";
  if (slope < 135) return "challenging";
  return "hard";
}

// The tee most golfers play: the middle of the rated men's tees by length.
export function referenceTee(tees: Tee[]): Tee | null {
  const men = tees.filter((t) => t.slope && t.rating && t.gender !== "Female").sort((a, b) => (a.yards ?? 0) - (b.yards ?? 0));
  const pool = men.length ? men : tees.filter((t) => t.slope && t.rating);
  return pool.length ? pool[Math.floor(pool.length / 2)] : null;
}

export function difficulty(c: Course): { level: Level; tee: Tee | null } | null {
  for (const l of c.scorecard?.layouts ?? []) {
    const tee = referenceTee(l.tees);
    if (tee?.slope) return { level: levelOfSlope(tee.slope), tee };
  }
  if (c.layout !== "regulation" || (c.holes <= 9 && (c.scorecard?.layouts[0]?.par ?? 36) <= 32)) return { level: "beginner", tee: null };
  return null;
}
