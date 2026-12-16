"use client";

import { createContext, useContext } from "react";

// A small id → name and town list, sent once with the site's frame, so a course's
// loading screen can show its name the moment it's tapped.
export type CourseName = { name: string; city: string };
const Ctx = createContext<Record<string, CourseName>>({});

export function CourseNamesProvider({ names, children }: { names: Record<string, CourseName>; children: React.ReactNode }) {
  return <Ctx.Provider value={names}>{children}</Ctx.Provider>;
}

export const useCourseNames = () => useContext(Ctx);
