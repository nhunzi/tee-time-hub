// Sign in step 1: text a 6-digit code to the number.
import { startLogin } from "@/lib/auth";
import { normalizePhone } from "@/lib/sms";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  // "website" is a hidden field people never fill; bots do.
  if (b?.website) return Response.json({ ok: true });
  const phone = normalizePhone(String(b?.phone ?? ""));
  if (!phone) return Response.json({ ok: false, error: "Enter a 10-digit US mobile number." }, { status: 400 });
  try {
    const r = await startLogin(phone);
    return "error" in r ? Response.json({ ok: false, error: r.error }, { status: 400 }) : Response.json({ ok: true, testCode: r.testCode });
  } catch (e) {
    console.error("login start failed:", (e as Error).message);
    return Response.json({ ok: false, error: "Couldn't send a code. Try again in a minute." }, { status: 500 });
  }
}
