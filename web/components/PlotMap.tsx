// A yardage-book style plot: you at the centre, rings at 15/30/45 minutes, courses as dots.
// Stands in for the Google map until the Maps key is connected.
import Link from "next/link";
import type { Result } from "@/lib/search";

export default function PlotMap({ results, origin, query }: { results: Result[]; origin: { lat: number; lng: number; label: string }; query: string }) {
  const size = 720;
  const c = size / 2;
  const maxDrive = Math.max(45, ...results.map((r) => r.drive));
  const scale = (c - 30) / maxDrive; // px per minute of drive
  const rings = [15, 30, 45, 60, 90].filter((m) => m <= maxDrive);
  const pts = results.map((r, i) => {
    const dy = r.course.lat - origin.lat;
    const dx = (r.course.lng - origin.lng) * Math.cos((origin.lat * Math.PI) / 180);
    const len = Math.hypot(dx, dy) || 1;
    const rad = r.drive * scale;
    return { r, i, x: c + (dx / len) * rad, y: c - (dy / len) * rad };
  });
  return (
    <svg className="plot" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Courses by direction and drive time">
      {rings.map((m) => (
        <g key={m}>
          <circle cx={c} cy={c} r={m * scale} fill="none" stroke="#d6d0bf" strokeDasharray={m % 30 ? "3 5" : undefined} />
          <text x={c + m * scale * 0.71 + 4} y={c + m * scale * 0.71 + 14} fontSize="13" fill="#646b63">{m} min</text>
        </g>
      ))}
      <path d="M24 44 L30 22 L36 44 Z" fill="#1d231f" />
      <text x={30} y={60} fontSize="13" fontWeight="600" fill="#1d231f" textAnchor="middle">N</text>
      <rect x={c - 5} y={c - 5} width={10} height={10} fill="#1d231f" />
      <text x={c + 9} y={c + 16} fontSize="13" fill="#1d231f">{origin.label}</text>
      {pts
        .slice()
        .reverse()
        .map(({ r, i, x, y }) => (
          <Link key={r.course.id} href={`/course/${r.course.id}?${query}`}>
            <circle cx={x} cy={y} r={i < 5 ? 9 : 5} fill={i < 5 ? "#2c5a3c" : "#fbfaf5"} stroke="#2c5a3c" strokeWidth="1.5">
              <title>{`${r.course.name}, ${r.drive} min`}</title>
            </circle>
            {i < 5 && (
              <>
                <text x={x} y={y + 4} fontSize="11" fontWeight="700" fill="#f4f1e8" textAnchor="middle">{i + 1}</text>
                <text x={x < c ? x - 13 : x + 13} y={y + 4} textAnchor={x < c ? "end" : "start"} fontSize="14" fontWeight="600" fill="#1d231f" paintOrder="stroke" stroke="#fbfaf5" strokeWidth="4">
                  {r.course.name}
                </text>
              </>
            )}
          </Link>
        ))}
    </svg>
  );
}
