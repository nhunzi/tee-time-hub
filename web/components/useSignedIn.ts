"use client";
// True once the golfer has signed in on this device. Reads the small "tt_in"
// cookie (the real login cookie can't be read by the page, on purpose).
import { useEffect, useState } from "react";

export function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    setSignedIn(document.cookie.split("; ").some((c) => c === "tt_in=1"));
  }, []);
  return signedIn;
}
