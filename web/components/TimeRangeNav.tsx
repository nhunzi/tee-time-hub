"use client";
// The tee time range slider on the course page: letting go reloads the tee
// sheet for the new hours, staying on the Tee times tab.
import { useRouter } from "next/navigation";
import RangeSlider from "./RangeSlider";
import type { Range } from "@/lib/dates";

export default function TimeRangeNav({ path, query, value }: { path: string; query: string; value: Range }) {
  const router = useRouter();
  return (
    <RangeSlider
      id="course-tee"
      value={value}
      onCommit={(r) => {
        const q = new URLSearchParams(query);
        q.set("t", `${r.from}-${r.to}`);
        router.replace(`${path}?${q.toString()}#times`, { scroll: false });
      }}
    />
  );
}
