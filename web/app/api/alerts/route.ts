// Signup for weekly picks. A phone gets a 6-digit code to type on the page; an
// email gets a confirm link. Nothing weekly is sent until one of those is done.
import { cleanQuery, confirmEmail, saveAlert, sendEmail, siteUrl, startPhoneAlert, validEmail } from "@/lib/alerts";
import { normalizePhone } from "@/lib/sms";

const bad = (error: string, status = 400) => Response.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const day = Number(b?.day);
  // "website" is a hidden field people never fill; bots do.
  if (!b || b.website || !Number.isInteger(day) || day < 0 || day > 6 || typeof b.q !== "string") return bad("Something went wrong. Reload and try again.");
  const query = cleanQuery(b.q);
  try {
    if (typeof b.phone === "string") {
      const phone = normalizePhone(b.phone);
      if (!phone) return bad("Enter a 10-digit US mobile number.");
      const r = await startPhoneAlert(phone, query, day);
      return "error" in r ? bad(r.error) : Response.json({ ok: true, id: r.id });
    }
    const email = typeof b.email === "string" ? b.email.trim() : "";
    if (!validEmail(email)) return bad("Check the email address.");
    const saved = await saveAlert(email, query, day);
    if (!saved) return bad("That email already has picks for every day.");
    if (saved.confirmed) return Response.json({ ok: true, confirmed: true });
    await sendEmail(email, confirmEmail({ id: saved.id, query, play_day: day }, siteUrl(req)));
    return Response.json({ ok: true, confirmed: false });
  } catch (e) {
    console.error("alert signup failed:", (e as Error).message);
    return bad("Couldn't save that. Try again in a minute.", 500);
  }
}
