"use client";
// Right side of the masthead: an Alerts link on every page (so people find out
// texts exist before they need one), plus a way back to search on course pages.
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MastNav() {
  const path = usePathname();
  const alerts = path !== "/alerts" ? <Link href="/alerts" className="mast-link quiet">Alerts</Link> : null;
  if (path === "/") return alerts;
  // Results already has the search bar at the top (tap to edit); a second way back is clutter.
  // The logo still goes to a fresh search from every page.
  if (path === "/results") return alerts;
  return (
    <span className="mast-links">
      {alerts}
      <Link href="/" className="mast-link">New search</Link>
    </span>
  );
}
