// Live tee times. Nothing is connected in v1.
//
// Each source is a provider keyed by something on the course record (GolfNow's
// facility id, a course-consent feed id, ...). Adding a source means writing one
// provider and listing it below; search and course pages don't change.
// Live data only ever comes from official APIs or a course's written consent.
import type { Course } from "./courses.ts";

export type TeeTime = {
  start: string; // ISO date-time, course local
  players: number; // open spots
  holes: 9 | 18;
  price: number | null; // per player, USD; null when the course hasn't posted rates
  bookUrl: string;
};

export interface TeeTimeProvider {
  name: string;
  handles(course: Course): boolean;
  teeTimes(course: Course, date: string, players: number): Promise<TeeTime[]>;
}

export const PROVIDERS: TeeTimeProvider[] = [
  // golfNowProvider: handles(c) => c.gnFacility != null, once GolfNow affiliate API access is approved.
];

export function providerFor(course: Course): TeeTimeProvider | undefined {
  return PROVIDERS.find((p) => p.handles(course));
}
