"use client";
// Pop-up menus built on <details data-dismiss> (like Sort) close when you tap
// anywhere else on the page or press Escape.
import { useEffect } from "react";

export default function CloseOnOutside() {
  useEffect(() => {
    const close = (except?: Node | null) => {
      document.querySelectorAll<HTMLDetailsElement>("details[data-dismiss][open]").forEach((d) => {
        if (!except || !d.contains(except)) d.open = false;
      });
    };
    const onDown = (e: PointerEvent) => close(e.target as Node);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  return null;
}
