/// <reference types="google.maps" />
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps, MAP_ID, onGoogleError } from "@/lib/gmaps";

export type MapPoint = { id: string; name: string; lat: number; lng: number; drive: number; rank: number };

export default function ResultsMap({ apiKey, origin, points, query }: {
  apiKey: string;
  origin: { lat: number; lng: number; label: string };
  points: MapPoint[];
  query: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  useEffect(() => onGoogleError(setGoogleError), []);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps(apiKey)
      .then(async (maps) => {
        if (cancelled || !el.current) return;
        const { Map } = (await maps.importLibrary("maps")) as google.maps.MapsLibrary;
        const { AdvancedMarkerElement, PinElement } = (await maps.importLibrary("marker")) as google.maps.MarkerLibrary;
        const map = new Map(el.current, {
          center: origin,
          zoom: 10,
          mapId: MAP_ID,
          mapTypeId: "hybrid",
          streetViewControl: false,
          fullscreenControl: false,
        });
        const bounds = new maps.LatLngBounds(origin);
        const home = document.createElement("div");
        home.className = "map-home";
        home.textContent = origin.label;
        new AdvancedMarkerElement({ map, position: origin, content: home, title: origin.label });
        for (const p of points) {
          const top = p.rank <= 5;
          const pin = new PinElement({
            background: top ? "#2c5a3c" : "#fbfaf5",
            borderColor: "#2c5a3c",
            glyphColor: top ? "#f4f1e8" : "#2c5a3c",
            glyphText: top ? String(p.rank) : "",
            scale: top ? 1.1 : 0.75,
          });
          const m = new AdvancedMarkerElement({ map, position: p, content: pin, title: `${p.name} · ${p.drive} min`, gmpClickable: true });
          m.addEventListener("gmp-click", () => router.push(`/course/${p.id}?${query}`));
          if (top) bounds.extend(p);
        }
        map.fitBounds(bounds, 40);
      })
      .catch((e) => {
        setFailed(true);
        setGoogleError((g) => g ?? (e as Error).message);
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey, origin, points, query, router]);

  if (failed && !googleError) return <p className="empty">The map couldn&apos;t load. Try the list.</p>;
  return (
    <>
      {googleError && <p className="small muted">The map couldn&apos;t load. Google says: <code>{googleError}</code></p>}
      {!failed && <div ref={el} className="gmap" role="region" aria-label="Map of courses" />}
    </>
  );
}
