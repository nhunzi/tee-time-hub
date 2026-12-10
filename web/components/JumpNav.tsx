"use client";
// Course page tabs: Tee times, Weather, Course, Reviews. One section shows at a
// time so the page isn't one long scroll. Each tab says what's inside ("14 open",
// "38–44° · dry"). The page server-renders the default tab in data-tab; a #hash
// (e.g. a link to #course) picks another.
import { useEffect, useState } from "react";

export type JumpItem = { id: string; label: string; hint: string };

export default function JumpNav({ items, initial }: { items: JumpItem[]; initial: string }) {
  const [active, setActive] = useState(initial);

  const show = (id: string, scroll: boolean) => {
    setActive(id);
    const page = document.querySelector<HTMLElement>(".course");
    if (page) page.dataset.tab = id;
    history.replaceState(null, "", `${location.pathname}${location.search}#${id}`);
    window.dispatchEvent(new Event("resize")); // maps inside a newly shown tab redraw
    if (scroll) {
      const nav = document.querySelector(".jump");
      if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: "start" });
    }
  };

  useEffect(() => {
    const fromHash = () => {
      const id = location.hash.slice(1);
      if (items.some((i) => i.id === id)) show(id, false);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  return (
    <nav className="jump" role="tablist" aria-label="Course sections">
      {items.map((i) => (
        <a
          key={i.id}
          href={`#${i.id}`}
          role="tab"
          aria-selected={active === i.id}
          aria-current={active === i.id ? "true" : undefined}
          onClick={(e) => {
            e.preventDefault();
            show(i.id, true);
          }}
        >
          <b>{i.label}</b>
          <small>{i.hint}</small>
        </a>
      ))}
    </nav>
  );
}
