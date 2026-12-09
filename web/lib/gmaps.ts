/// <reference types="google.maps" />
// Loads the Google Maps JavaScript API once per page, in the browser.
// The key is restricted to our domains in Google Cloud, so it is safe to send to the browser.
"use client";

let loading: Promise<typeof google.maps> | null = null;

// Google reports key problems only in the browser console, which can't be seen on a phone.
// Keep the last Google error so the page can show it in plain text.
let lastError: string | null = null;
const listeners = new Set<(msg: string) => void>();

function report(msg: string) {
  lastError = msg;
  listeners.forEach((fn) => fn(msg));
}

export function onGoogleError(fn: (msg: string) => void): () => void {
  if (lastError) fn(lastError);
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function watchGoogleErrors() {
  const original = console.error;
  console.error = (...args: unknown[]) => {
    const text = args.map(String).join(" ");
    if (text.includes("Google Maps JavaScript API") || text.includes("MapsRequestError")) report(text.slice(0, 300));
    original(...args);
  };
  (window as unknown as { gm_authFailure: () => void }).gm_authFailure = () =>
    report(lastError ?? "Google rejected the API key (gm_authFailure).");
}

export function loadGoogleMaps(key: string): Promise<typeof google.maps> {
  if (loading) return loading;
  watchGoogleErrors();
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
