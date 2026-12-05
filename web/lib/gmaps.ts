/// <reference types="google.maps" />
// Loads the Google Maps JavaScript API once per page, in the browser.
// The key is restricted to our domains in Google Cloud, so it is safe to send to the browser.
"use client";

let loading: Promise<typeof google.maps> | null = null;

export function loadGoogleMaps(key: string): Promise<typeof google.maps> {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const cb = "__ttgmaps";
    (window as unknown as Record<string, () => void>)[cb] = () => resolve(google.maps);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=${cb}`;
    s.async = true;
    s.onerror = () => reject(new Error("Google Maps failed to load"));
    document.head.appendChild(s);
  });
  return loading;
}

// Map ID enables Google's newer markers. DEMO_MAP_ID works until we make our own.
export const MAP_ID = "DEMO_MAP_ID";
