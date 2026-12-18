// Looks for new openings on every watch and texts them. Not scheduled yet: Vercel's
// free plan runs jobs once a day, and openings need checking every few minutes.
// Schedule it (Vercel Pro, or an outside scheduler) once a live tee sheet feed exists.
import { checkWatches, siteUrl } from "@/lib/alerts";

export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json(await checkWatches(siteUrl()));
}
