"use client";
// Right side of the masthead: the region on the search page, a way back to search
// on course pages, and an Alerts link once someone has signed in on this device.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSignedIn } from "./useSignedIn";

export default function MastNav() {
  const path = usePathname();
  const signedIn = useSignedIn();
  const alerts = signedIn && path !== "/alerts" ? <Link href="/alerts" className="mast-link quiet">Alerts</Link> : null;
  if (path === "/") return alerts ?? <span className="region">Capital Region golf</span>;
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
