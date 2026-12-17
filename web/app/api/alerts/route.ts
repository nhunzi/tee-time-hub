// Signup for weekly picks: saves the email and search, then emails a confirm link.
// Nothing is sent to an address until its owner taps that link.
import { cleanQuery, confirmEmail, saveAlert, sendEmail, siteUrl, validEmail } from "@/lib/alerts";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const email = typeof b?.email === "string" ? b.email.trim() : "";
  const day = Number(b?.day);
  // "website" is a hidden field people never fill; bots do.
  if (b?.website || !validEmail(email) || !Number.isInteger(day) || day < 0 || day > 6 || typeof b?.q !== "string") {
    return Response.json({ ok: false, error: "Check the email address." }, { status: 400 });
  }
  const query = cleanQuery(b.q);
  try {
    const saved = await saveAlert(email, query, day);
    if (!saved) return Response.json({ ok: false, error: "That email already has picks for every day." }, { status: 400 });
    if (saved.confirmed) return Response.json({ ok: true, confirmed: true });
    const site = siteUrl(req);
    await sendEmail(email, confirmEmail({ id: saved.id, query, play_day: day }, site));
    return Response.json({ ok: true, confirmed: false });
  } catch (e) {
    console.error("alert signup failed:", (e as Error).message);
    return Response.json({ ok: false, error: "Couldn't save that. Try again in a minute." }, { status: 500 });
  }
}
