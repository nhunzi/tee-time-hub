// Short link in the Saturday text: opens that golfer's search for the coming play day.
import { redirect } from "next/navigation";
import { saturdayTextBySlug } from "@/lib/alerts";
import { addDays, todayIn, weekday } from "@/lib/dates";
import { getRegion } from "@/lib/regions";

export default async function Short({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = await saturdayTextBySlug(slug);
  if (!t) redirect("/");
  let date = todayIn(getRegion(new URLSearchParams(t.query).get("r") ?? undefined).timeZone);
  while (weekday(date) !== t.play_day) date = addDays(date, 1);
  redirect(`/results?${t.query}&d=${date}`);
}
