"use client";
// Right side of the masthead: one Menu button on every page. It opens a short
// list of the app's sections, so new features get a home here instead of more
// links crowding the header.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSignedIn } from "./useSignedIn";

export default function MastNav() {
  const path = usePathname();
  const signedIn = useSignedIn();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Close on navigation, on Escape and on a tap outside the menu.
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const tap = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", tap);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("mousedown", tap);
    };
  }, [open]);

  const items = [
    { href: "/", label: "Find a round", note: "Compare courses for a day and time" },
    { href: "/alerts", label: "Alerts", note: signedIn ? "Your tee time alerts and weekly text" : "Get a text when a tee time opens" },
    { href: "/about", label: "About", note: "Where our rates and tee times come from" },
  ];

  return (
    <div className="menu" ref={box}>
      <button type="button" className="menu-btn" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          {open ? (
            <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d="M2 4.5h14M2 9h14M2 13.5h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
        Menu
      </button>
      {open && (
        <nav id="site-menu" className="menu-panel" aria-label="Site">
          <ul>
            {items.map((it) => (
              <li key={it.href}>
                <Link href={it.href} aria-current={path === it.href ? "page" : undefined}>
                  <b>{it.label}</b>
                  <span>{it.note}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="menu-foot">
            {signedIn ? <Link href="/alerts#account">Signed in · Account</Link> : <Link href="/alerts">Sign in with your phone</Link>}
          </div>
        </nav>
      )}
    </div>
  );
}
