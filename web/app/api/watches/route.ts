// Saves an opening alert (a "watch") for the signed-in golfer. With an id, edits that one.
import { currentUser } from "@/lib/auth";
import { cleanWatch, saveWatch, updateWatch } from "@/lib/alerts";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const w = cleanWatch(body);
  if (!w) return Response.json({ ok: false, error: "Pick at least one course, one day and a time." }, { status: 400 });
  const id = typeof body?.id === "string" ? body.id : null;
  const saved = id ? await updateWatch(user.id, id, w) : await saveWatch(user.id, w);
  return saved ? Response.json({ ok: true }) : Response.json({ ok: false, error: "Couldn't save that." }, { status: 500 });
}
