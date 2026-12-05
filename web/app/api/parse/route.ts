// POST { text, region } -> the search fields the sentence asks for.
// Rule-based today; an LLM parser slots in here later, with this as the fallback.
import { todayIn } from "@/lib/dates";
import { parseQuery } from "@/lib/parse";
import { getRegion } from "@/lib/regions";

export async function POST(req: Request) {
  const { text, region } = await req.json().catch(() => ({}));
  if (typeof text !== "string" || text.length > 300) return Response.json({}, { status: 400 });
  const r = getRegion(region);
  return Response.json(parseQuery(text, todayIn(r.timeZone), r.origins));
}
