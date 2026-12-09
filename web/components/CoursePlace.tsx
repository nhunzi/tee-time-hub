/// <reference types="google.maps" />
"use client";
// Google content for a course page: satellite map, photos, rating and up to 5 reviews.
// Loaded live in the browser on every visit. Google's terms don't allow storing it.

import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps, MAP_ID, onGoogleError } from "@/lib/gmaps";

type Photo = { url: string; credit: string | null; creditUrl: string | null };
type Review = { author: string; authorUrl: string | null; rating: number | null; when: string | null; text: string };
type Info = { rating: number | null; count: number | null; url: string | null; address: string | null; photos: Photo[]; reviews: Review[] };

export default function CoursePlace({ apiKey, placeId, name, city, state, lat, lng }: {
  apiKey: string;
  placeId?: string | null;
  name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
}) {
  const mapEl = useRef<HTMLDivElement>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [status, setStatus] = useState<"loading" | "done" | "none" | "error">("loading");
  const [googleError, setGoogleError] = useState<string | null>(null);
  useEffect(() => onGoogleError(setGoogleError), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const maps = await loadGoogleMaps(apiKey);
        const { Map } = (await maps.importLibrary("maps")) as google.maps.MapsLibrary;
        const { AdvancedMarkerElement } = (await maps.importLibrary("marker")) as google.maps.MarkerLibrary;
        const { Place } = (await maps.importLibrary("places")) as google.maps.PlacesLibrary;
        if (cancelled || !mapEl.current) return;
        const map = new Map(mapEl.current, {
          center: { lat, lng },
          zoom: 15,
          mapId: MAP_ID,
          mapTypeId: "satellite",
          streetViewControl: false,
          fullscreenControl: false,
        });
        const fields = ["displayName", "location", "formattedAddress", "rating", "userRatingCount", "photos", "reviews", "googleMapsURI"];
        let places: google.maps.places.Place[];
        if (placeId) {
          // Stored place ID: a direct lookup, cheaper and always the right place.
          const place = new Place({ id: placeId });
          await place.fetchFields({ fields });
          places = [place];
        } else {
          const d = 0.15; // search within roughly 10 miles of our pin
          ({ places } = await Place.searchByText({
            textQuery: `${name}, ${city}, ${state}`,
            fields,
            locationBias: { north: lat + d, south: lat - d, east: lng + d, west: lng - d },
            maxResultCount: 1,
          }));
        }
        if (cancelled) return;
        const p = places[0];
        if (!p) {
          new AdvancedMarkerElement({ map, position: { lat, lng } });
          setStatus("none");
          return;
        }
        if (p.location) {
          map.setCenter(p.location);
          new AdvancedMarkerElement({ map, position: p.location, title: p.displayName ?? name });
        }
        setInfo({
          rating: p.rating ?? null,
          count: p.userRatingCount ?? null,
          url: p.googleMapsURI ?? null,
          address: p.formattedAddress ?? null,
          photos: (p.photos ?? []).slice(0, 6).map((ph) => ({
            url: ph.getURI({ maxWidth: 900 }),
            credit: ph.authorAttributions[0]?.displayName ?? null,
            creditUrl: ph.authorAttributions[0]?.uri ?? null,
          })),
          reviews: (p.reviews ?? []).slice(0, 5).map((r) => ({
            author: r.authorAttribution?.displayName ?? "Google user",
            authorUrl: r.authorAttribution?.uri ?? null,
            rating: r.rating,
            when: r.relativePublishTimeDescription,
            text: r.text ?? "",
          })),
        });
        setStatus("done");
      } catch (e) {
        console.error(e);
        if (!cancelled) {
          setStatus("error");
          setGoogleError((g) => g ?? (e as Error).message);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiKey, name, city, state, lat, lng]);

  return (
    <>
      {info && info.photos.length > 0 && (
        <div className="photos">
          {info.photos.map((ph) => (
            <figure key={ph.url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ph.url} alt={`${name}`} loading="lazy" />
              {ph.credit && (
                <figcaption>
                  Photo: {ph.creditUrl ? <a href={ph.creditUrl} target="_blank" rel="noopener">{ph.credit}</a> : ph.credit}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}
      <div ref={mapEl} className="gmap gmap-course" role="region" aria-label={`Satellite map of ${name}`} />
      {(status === "error" || googleError) && (
        <p className="small muted">Google content couldn&apos;t load.{googleError && <> Google says: <code>{googleError}</code></>}</p>
      )}

      {info && (info.rating != null || info.reviews.length > 0) && (
        <>
          <h2>Google reviews</h2>
          {info.rating != null && (
            <p className="g-rating">
              <b>{info.rating.toFixed(1)}</b> on Google · {info.count?.toLocaleString()} ratings
              {info.url && <> · <a href={info.url} target="_blank" rel="noopener">Open in Google Maps</a></>}
            </p>
          )}
          <ul className="reviews">
            {info.reviews.map((r, i) => (
              <li key={i}>
                <div className="review-head">
                  <b>{r.authorUrl ? <a href={r.authorUrl} target="_blank" rel="noopener">{r.author}</a> : r.author}</b>
                  <span className="muted"> · {r.rating != null ? `${r.rating}/5` : ""}{r.when ? ` · ${r.when}` : ""}</span>
                </div>
                <p>{r.text}</p>
              </li>
            ))}
          </ul>
          <p className="small muted">Ratings, reviews and photos from Google.</p>
        </>
      )}
    </>
  );
}
