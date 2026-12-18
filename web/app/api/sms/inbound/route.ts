// Twilio calls this when someone texts our number. STOP (and the other standard
// opt-out words) deletes the account and every alert for that number. Twilio itself sends the
// STOP and HELP replies and blocks further texts, so this only cleans up our side.
// In Twilio, set the number's "A message comes in" webhook to
// https://518teetimes.com/api/sms/inbound (HTTP POST).
import { deleteUserByPhone } from "@/lib/auth";
import { normalizePhone, validTwilioSignature } from "@/lib/sms";

const STOP_WORDS = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "OPTOUT", "REVOKE"];
const EMPTY = new Response("<Response/>", { headers: { "Content-Type": "text/xml" } });

export async function POST(req: Request) {
  const form = await req.formData();
  const params = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? u.host;
  const url = `https://${host}${u.pathname}${u.search}`;
  if (!validTwilioSignature(url, params, req.headers.get("x-twilio-signature"))) {
    return new Response("Forbidden", { status: 403 });
  }
  const word = (params.Body ?? "").trim().toUpperCase();
  const phone = normalizePhone(params.From ?? "");
  if (phone && STOP_WORDS.includes(word)) {
    await deleteUserByPhone(phone);
    console.log("sms stop: account removed");
  }
  return EMPTY.clone();
}
