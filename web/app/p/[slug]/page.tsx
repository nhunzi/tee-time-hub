// Short link in the weekly text: opens that golfer's search for the coming play day.
import { redirect } from "next/navigation";
import { alertBySlug } from "@/lib/alerts";
import { addDays, todayIn, weekday } from "@/lib/dates";
import { getRegion } from "@/lib/regions";

export default async function Short({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await alertBySlug(slug);
  if (!a) redirect("/");
  const today = todayIn(getRegion(new URLSearchParams(a.query).get("r") ?? undefined).timeZone);
  let date = today;
  while (weekday(date) !== a.play_day) date = addDays(date, 1);
  redirect(`/results?${a.query}&d=${date}`);
}
