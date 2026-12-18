// Checks the 6-digit code texted at signup.
import { verifyPhoneAlert } from "@/lib/alerts";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  try {
    const r = await verifyPhoneAlert(String(b?.id ?? ""), String(b?.code ?? "").trim());
    return "error" in r ? Response.json({ ok: false, error: r.error }, { status: 400 }) : Response.json({ ok: true });
  } catch (e) {
    console.error("verify failed:", (e as Error).message);
    return Response.json({ ok: false, error: "Couldn't check that. Try again in a minute." }, { status: 500 });
  }
}
