"use client";
// Google rating on a results card. Loads when the card comes near the screen,
// so courses nobody scrolls to cost nothing.
import { useEffect, useRef, useState } from "react";
import { getPlace } from "@/lib/placeCache";

export default function CourseRating({ apiKey, placeId, withPhotos }: { apiKey: string; placeId: string; withPhotos: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(withPhotos);
  const [r, setR] = useState<{ rating: number; count: number } | null>(null);

  useEffect(() => {
    if (near || !ref.current) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "300px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    getPlace(apiKey, placeId, withPhotos)
      .then((p) => {
        if (!cancelled && p.rating != null) setR({ rating: p.rating, count: p.userRatingCount ?? 0 });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [near, apiKey, placeId, withPhotos]);

  return (
    <span ref={ref} className="row-rating">
      {r && (
        <>
          <b>★ {r.rating.toFixed(1)}</b> <small>({r.count.toLocaleString()} on Google)</small>
        </>
      )}
    </span>
  );
}
