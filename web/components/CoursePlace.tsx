/// <reference types="google.maps" />
"use client";
import { bestPhotos } from "@/lib/placePhotos";
// Google content for a course page: satellite map, photos, rating and up to 5 reviews.
// Loaded live in the browser on every visit. Google's terms don't allow storing it.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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

  // The page leaves empty slots (#cp-hero, #cp-rating, #cp-map, #cp-reviews);
  // this one component fills them, so Google is asked once per visit.
  const [slots, setSlots] = useState<Record<"hero" | "rating" | "map" | "reviews", HTMLElement | null> | null>(null);
  useEffect(() => {
    setSlots({
      hero: document.getElementById("cp-hero"),
      rating: document.getElementById("cp-rating"),
      map: document.getElementById("cp-map"),
      reviews: document.getElementById("cp-reviews"),
    });
  }, []);

  useEffect(() => {
    if (!slots) return;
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
          photos: bestPhotos(p).slice(0, 3).map((ph) => ({
            url: ph.getURI({ maxWidth: 1600 }),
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
  }, [slots, apiKey, placeId, name, city, state, lat, lng]);

  if (!slots) return null;
  const err = (status === "error" || googleError) && (
    <p className="fine">Google content couldn&apos;t load.{googleError && <> Google says: <code>{googleError}</code></>}</p>
  );
  return (
    <>
      {slots.hero && info && info.photos.length > 0 &&
        createPortal(
          <div className="photos">
            {info.photos.map((ph) => (
              <figure key={ph.url}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.url} alt={name} loading="lazy" />
                {ph.credit && (
                  <figcaption>
                    {ph.creditUrl ? <a href={ph.creditUrl} target="_blank" rel="noopener">{ph.credit}</a> : ph.credit} · Google
                  </figcaption>
                )}
              </figure>
            ))}
          </div>,
          slots.hero
        )}
      {slots.rating && info?.rating != null &&
        createPortal(
          <>
            {" · "}
            <a href="#reviews" className="c-rating">★ {info.rating.toFixed(1)} <small>({info.count?.toLocaleString()} on Google)</small></a>
          </>,
          slots.rating
        )}
      {slots.map &&
        createPortal(
          <>
            <div ref={mapEl} className="gmap gmap-course" role="region" aria-label={`Satellite map of ${name}`} />
            {err}
          </>,
          slots.map
        )}
      {slots.reviews &&
        createPortal(
          info && info.reviews.length > 0 ? (
            <>
              {info.rating != null && (
                <p className="g-rating">
                  <b>{info.rating.toFixed(1)}</b> <span className="stars" aria-hidden>{"★".repeat(Math.round(info.rating))}</span> · {info.count?.toLocaleString()} ratings
                  {info.url && <> · <a href={info.url} target="_blank" rel="noopener">Google Maps</a></>}
                </p>
              )}
              <ul className="reviews">
                {info.reviews.map((r, i) => (
                  <li key={i}>
                    <div className="review-head">
                      <b>{r.authorUrl ? <a href={r.authorUrl} target="_blank" rel="noopener">{r.author}</a> : r.author}</b>
                      <span>{r.rating != null ? "★".repeat(r.rating) : ""}{r.when ? ` · ${r.when}` : ""}</span>
                    </div>
                    <p>{r.text}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : status === "loading" ? (
            <p className="fine">Loading reviews…</p>
          ) : (
            <p className="fine">No Google reviews for this course.</p>
          ),
          slots.reviews
        )}
    </>
  );
}
