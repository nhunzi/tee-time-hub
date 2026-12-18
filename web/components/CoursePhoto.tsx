"use client";
// A course's first Google photo on its results card, loaded when the card nears the screen. Loaded live by place ID
// (Google doesn't allow storing its photos) and credited to the photographer.
import { useEffect, useRef, useState } from "react";
import { getPlace } from "@/lib/placeCache";
import { bestPhotos } from "@/lib/placePhotos";

type Shot = { url: string; credit: string | null; creditUrl: string | null };

export default function CoursePhoto({ apiKey, placeId, name, href }: { apiKey: string; placeId: string; name: string; href: string }) {
  const [shot, setShot] = useState<Shot | null>(null);
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (near || !ref.current) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "400px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    (async () => {
      try {
        const place = await getPlace(apiKey, placeId);
        const ph = bestPhotos(place)[0];
        if (cancelled) return;
        if (!ph) return setFailed(true);
        setShot({
          url: ph.getURI({ maxWidth: 1600 }), // Google charges the same at any size; sharp on big screens
          credit: ph.authorAttributions[0]?.displayName ?? null,
          creditUrl: ph.authorAttributions[0]?.uri ?? null,
        });
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [near, apiKey, placeId]);

  if (failed) return null;
  return (
    <figure className="row-photo" ref={ref}>
      <a href={href} aria-label={name}>
        {shot ? <img src={shot.url} alt={`${name}`} loading="lazy" /> : <span className="row-photo-wait" />}
      </a>
      {shot && (
        <figcaption>
          {shot.credit && (shot.creditUrl ? <a href={shot.creditUrl} target="_blank" rel="noopener">{shot.credit}</a> : shot.credit)}
          {shot.credit ? " · " : ""}Google
        </figcaption>
      )}
    </figure>
  );
}
