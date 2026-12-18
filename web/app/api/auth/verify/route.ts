// Sign in step 2: check the code and start a session (sets the login cookie).
import { verifyLogin } from "@/lib/auth";
import { normalizePhone } from "@/lib/sms";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const phone = normalizePhone(String(b?.phone ?? ""));
  if (!phone) return Response.json({ ok: false, error: "Enter a 10-digit US mobile number." }, { status: 400 });
  try {
    const r = await verifyLogin(phone, String(b?.code ?? "").trim());
    return "error" in r ? Response.json({ ok: false, error: r.error }, { status: 400 }) : Response.json({ ok: true, isNew: r.isNew });
  } catch (e) {
    console.error("login verify failed:", (e as Error).message);
    return Response.json({ ok: false, error: "Couldn't check that. Try again in a minute." }, { status: 500 });
  }
}
