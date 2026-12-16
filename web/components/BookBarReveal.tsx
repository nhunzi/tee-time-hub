"use client";

import { useEffect } from "react";

// The bottom Book bar stays hidden while the page's own Book button is on screen,
// and slides up once you scroll past it, so the two never show at once.
export default function BookBarReveal() {
  useEffect(() => {
    const top = document.querySelector(".c-actions");
    const bar = document.querySelector(".bookbar");
    if (!top || !bar) return;
    const io = new IntersectionObserver(([e]) => bar.classList.toggle("shown", !e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(top);
    return () => io.disconnect();
  }, []);
  return null;
}
