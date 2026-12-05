// Google Maps key from Vercel's environment variables. Never commit it.
export function googleKey(): string | null {
  return process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || null;
}
