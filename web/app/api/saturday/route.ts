// Turns on weekly picks for the signed-in golfer, for the day and search given.
// With an id, edits that one (its search and day).
import { currentUser } from "@/lib/auth";
import { cleanQuery, DAYS, saveSaturdayText, updateSaturdayText } from "@/lib/alerts";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const b = await req.json().catch(() => null);
  const day = Number(b?.day);
  if (!Number.isInteger(day) || day < 0 || day > 6 || typeof b?.q !== "string") return Response.json({ ok: false, error: "Something went wrong. Reload and try again." }, { status: 400 });
  const q = cleanQuery(b.q);
  if (typeof b?.id === "string") {
    const t = await updateSaturdayText(user.id, b.id, q, day);
    if (t === "taken") return Response.json({ ok: false, error: `You already have ${DAYS[day]} picks. Edit that one instead.` }, { status: 409 });
    return t ? Response.json({ ok: true }) : Response.json({ ok: false, error: "Couldn't save that." }, { status: 500 });
  }
  const t = await saveSaturdayText(user.id, q, day);
  return t ? Response.json({ ok: true }) : Response.json({ ok: false, error: "Couldn't save that." }, { status: 500 });
}
