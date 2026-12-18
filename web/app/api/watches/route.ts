// Saves a tee time alert (watch) for the signed-in golfer.
import { currentUser } from "@/lib/auth";
import { cleanWatch, saveWatch } from "@/lib/alerts";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const w = cleanWatch(await req.json().catch(() => null));
  if (!w) return Response.json({ ok: false, error: "Pick at least one course and one day." }, { status: 400 });
  const saved = await saveWatch(user.id, w);
  return saved ? Response.json({ ok: true }) : Response.json({ ok: false, error: "Couldn't save that." }, { status: 500 });
}
