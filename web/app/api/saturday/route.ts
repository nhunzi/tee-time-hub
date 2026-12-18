// Turns on the weekly text for the signed-in golfer, for the day and search given.
import { currentUser } from "@/lib/auth";
import { cleanQuery, saveSaturdayText } from "@/lib/alerts";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const b = await req.json().catch(() => null);
  const day = Number(b?.day);
  if (!Number.isInteger(day) || day < 0 || day > 6 || typeof b?.q !== "string") return Response.json({ ok: false, error: "Something went wrong. Reload and try again." }, { status: 400 });
  const t = await saveSaturdayText(user.id, cleanQuery(b.q), day);
  return t ? Response.json({ ok: true }) : Response.json({ ok: false, error: "Couldn't save that." }, { status: 500 });
}
