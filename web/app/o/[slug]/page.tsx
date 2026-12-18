// Short link in a tee time alert: opens the course page on that day, at the tee times.
import { redirect } from "next/navigation";
import { slotBySlug } from "@/lib/alerts";

export default async function Opening({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await slotBySlug(slug);
  if (!s) redirect("/");
  const date = typeof s.tee_date === "string" ? s.tee_date.slice(0, 10) : s.tee_date.toISOString().slice(0, 10);
  redirect(`/course/${s.course_id}?d=${date}&p=${s.players}#times`);
}
