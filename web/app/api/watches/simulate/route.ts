// Demo (sample tee times only): sends the text a real opening would, for the
// signed-in golfer's first watch, and returns it so the page can show it.
import { currentUser } from "@/lib/auth";
import { simulateOpening, siteUrl } from "@/lib/alerts";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const text = await simulateOpening(user.id, siteUrl(req));
  return text ? Response.json({ ok: true, text }) : Response.json({ ok: false, error: "Add an active watch first." }, { status: 400 });
}
