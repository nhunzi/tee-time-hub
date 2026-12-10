"use client";
// Radar over the course: live radar now, then forecast radar hour by hour.
// Tap an hour, or press play to watch the rain move.
import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps, MAP_ID, onGoogleError } from "@/lib/gmaps";
import type { RadarFrame } from "@/lib/radar";

type Props = { apiKey: string; lat: number; lng: number; name: string; frames: RadarFrame[] };

export default function RadarMap({ apiKey, lat, lng, name, frames }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const layers = useRef<google.maps.ImageMapType[]>([]);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Build the map once, with every frame loaded as a hidden layer so switching is instant.
  useEffect(() => {
    let cancelled = false;
    const off = onGoogleError(setError);
    loadGoogleMaps(apiKey)
      .then(async (gm) => {
        if (cancelled || !el.current) return;
        const map = new gm.Map(el.current, {
          center: { lat, lng },
          zoom: 7,
          mapId: MAP_ID,
          mapTypeId: "roadmap",
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "cooperative",
        });
        const { AdvancedMarkerElement, PinElement } = (await gm.importLibrary("marker")) as google.maps.MarkerLibrary;
        new AdvancedMarkerElement({ map, position: { lat, lng }, title: name, content: new PinElement({ background: "#2c5a3c", borderColor: "#1d231f", glyphColor: "#f4f1e8" }).element });
        // Name the pin, so it's clear where the course is.
        const tag = document.createElement("div");
        tag.className = "radar-pin-tag";
        tag.textContent = name;
        new AdvancedMarkerElement({ map, position: { lat, lng }, content: tag, zIndex: 1 });
        layers.current = frames.map((f, i) => {
          const layer = new gm.ImageMapType({
            getTileUrl: (c, z) => f.tiles.replace("{z}", String(z)).replace("{x}", String(c.x)).replace("{y}", String(c.y)),
            tileSize: new gm.Size(256, 256),
            opacity: i === 0 ? 0.7 : 0,
            name: f.label,
          });
          map.overlayMapTypes.push(layer);
          return layer;
        });
      })
      .catch((e) => setError(String(e.message ?? e)));
    return () => {
      cancelled = true;
      off();
    };
  }, [apiKey, lat, lng, name, frames]);

  // Show only the chosen frame.
  useEffect(() => {
    layers.current.forEach((l, i) => l.setOpacity(i === current ? 0.7 : 0));
  }, [current]);

  // Play: step through the hours, then pause on the last one.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setCurrent((c) => {
        if (c >= frames.length - 1) {
          setPlaying(false);
          return c;
        }
        return c + 1;
      });
    }, 700);
    return () => clearInterval(id);
  }, [playing, frames.length]);

  const f = frames[current];
  return (
    <div className="radar">
      <div className="radar-map" ref={el} role="region" aria-label={`Rain radar around ${name}`} />
      <div className="radar-now">
        <b>
          {f.kind === "live" ? "Live radar now" : `Forecast for ${f.label}`}
          {f.rain !== undefined && (
            <em className={f.rain >= 30 ? "wet" : "dry"}>{f.rain >= 30 ? ` · ${f.rain}% rain here` : " · dry here"}</em>
          )}
        </b>
        <span className="radar-key" aria-hidden="true"><i /> light → heavy rain</span>
      </div>
      <p className="radar-help">Tap an hour to see the forecast for that time, or press play.</p>
      <div className="radar-bar">
        <button
          type="button"
          className="radar-play"
          onClick={() => {
            if (!playing && current >= frames.length - 1) setCurrent(0);
            setPlaying(!playing);
          }}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? "❚❚" : "▶\uFE0E"}
        </button>
        <div className="radar-hours">
          {frames.map((fr, i) => (
            <button
              key={fr.time}
              type="button"
              aria-pressed={i === current}
              onClick={() => {
                setPlaying(false);
                setCurrent(i);
              }}
            >
              {fr.label}
            </button>
          ))}
        </div>
      </div>
      {frames.length === 1 && <p className="small muted">Forecast radar isn&apos;t available right now; showing live radar only.</p>}
      {error && <p className="small muted">The map couldn&apos;t load. Google says: <code>{error}</code></p>}
      <p className="small muted">A clear map means no rain within about 100 miles that hour. Radar: NWS and NOAA HRRR, via Iowa Environmental Mesonet.</p>
    </div>
  );
}
