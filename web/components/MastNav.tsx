"use client";
// Right side of the masthead: the region on the search page, a way back to search on course pages.
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MastNav() {
  const path = usePathname();
  if (path === "/") return <span className="region">Capital Region golf</span>;
  // Results already has the search bar at the top (tap to edit); a second way back is clutter.
  // The logo still goes to a fresh search from every page.
  if (path === "/results") return null;
  return <Link href="/" className="mast-link">New search</Link>;
}
