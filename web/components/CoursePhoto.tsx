"use client";
// A course's first Google photo, for the top results. Loaded live by place ID
// (Google doesn't allow storing its photos) and credited to the photographer.
import { useEffect, useState } from "react";
import { loadGoogleMaps } from "@/lib/gmaps";

type Shot = { url: string; credit: string | null; creditUrl: string | null };

export default function CoursePhoto({ apiKey, placeId, name, href }: { apiKey: string; placeId: string; name: string; href: string }) {
  const [shot, setShot] = useState<Shot | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const maps = await loadGoogleMaps(apiKey);
        const { Place } = (await maps.importLibrary("places")) as google.maps.PlacesLibrary;
        const place = new Place({ id: placeId });
        await place.fetchFields({ fields: ["photos"] });
        const ph = place.photos?.[0];
        if (cancelled) return;
        if (!ph) return setFailed(true);
        setShot({
          url: ph.getURI({ maxWidth: 900, maxHeight: 500 }),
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
  }, [apiKey, placeId]);

  if (failed) return null;
  return (
    <figure className="row-photo">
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
