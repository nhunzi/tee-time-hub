"use client";
// A Book / Call / Course site link that counts the tap, then behaves like a normal link.

export type TapInfo = { course: string; action: string; page: "results" | "course" | "map"; date?: string; window?: string; players?: number };

export default function TrackedLink({ tap, href, className, children, newTab = true }: {
  tap: TapInfo;
  href: string;
  className?: string;
  children: React.ReactNode;
  newTab?: boolean;
}) {
  function count() {
    const body = JSON.stringify(tap);
    if (!navigator.sendBeacon?.("/api/tap", new Blob([body], { type: "application/json" }))) {
      fetch("/api/tap", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  }
  return (
    <a className={className} href={href} onClick={count} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener" : undefined}>
      {children}
    </a>
  );
}
