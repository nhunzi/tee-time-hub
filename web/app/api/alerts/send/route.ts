// Run once a day by Vercel Cron (see vercel.json). Vercel sends CRON_SECRET as a
// bearer token, so nobody else can trigger a send.
import { sendDue, siteUrl } from "@/lib/alerts";

export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const out = await sendDue(siteUrl());
  console.log("alerts sent", JSON.stringify(out));
  return Response.json(out);
}
