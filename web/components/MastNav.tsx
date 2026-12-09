"use client";
// Right side of the masthead: the region on the search page, a way back to search everywhere else.
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MastNav() {
  const path = usePathname();
  if (path === "/") return <span className="region">Capital Region golf</span>;
  return <Link href="/" className="mast-link">New search</Link>;
}
