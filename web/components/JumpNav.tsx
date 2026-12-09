"use client";
// "On this page" links for the course page. Each one says what you'll find
// there ("14 open", "38–44° · dry"), and the section you're reading is marked.
import { useEffect, useState } from "react";

export type JumpItem = { id: string; label: string; hint: string };

export default function JumpNav({ items }: { items: JumpItem[] }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (seen[0]) setActive(seen[0].target.id);
      },
      { rootMargin: "-90px 0px -60% 0px" }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);

  return (
    <nav className="jump" aria-label="On this page">
      <span className="jump-lead">Jump to</span>
      {items.map((i) => (
        <a key={i.id} href={`#${i.id}`} aria-current={active === i.id ? "true" : undefined}>
          <b>{i.label}</b>
          <small>{i.hint}</small>
        </a>
      ))}
    </nav>
  );
}
