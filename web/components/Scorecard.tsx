// The course's scorecard: how hard it plays in plain words, every tee with its
// yardage, course rating and slope, and the holes folded underneath.
import type { Course, Tee } from "@/lib/courses";
import { difficulty, LEVELS, referenceTee } from "@/lib/difficulty";

const yds = (n: number | null) => (n ? n.toLocaleString("en-US") : "–");
const teeName = (t: Tee) => (t.gender === "Female" ? `${t.name} (women's)` : t.name);

export default function Scorecard({ c }: { c: Course }) {
  const sc = c.scorecard;
  const d = difficulty(c);
  if (!sc) {
    return (
      <>
        {d && <p className="level-line"><b className={`level lv-${d.level}`}>{LEVELS[d.level].label}</b> {LEVELS[d.level].plain}.</p>}
        <p>Scorecard not available yet.</p>
      </>
    );
  }
  return (
    <>
      {d && (
        <p className="level-line">
          <b className={`level lv-${d.level}`}>{LEVELS[d.level].label}</b> {LEVELS[d.level].plain}.
        </p>
      )}
      {sc.layouts.map((l, i) => {
        const ref = referenceTee(l.tees) ?? l.tees[Math.floor(l.tees.length / 2)];
        const holes = l.holes.filter((h) => h.par);
        // Hole yardages are keyed by tee name, sometimes in lower case.
        const yardsAt = (h: (typeof holes)[number]) =>
          ref ? h.yards[ref.name] ?? h.yards[ref.name.toLowerCase()] ?? null : null;
        const showYards = holes.some((h) => yardsAt(h));
        return (
          <div className="sc-layout" key={l.ogId}>
            {sc.layouts.length > 1 && <h4>{l.name || (i === 0 ? "Main course" : `Course ${i + 1}`)}</h4>}
            {l.tees.length > 0 ? (
              <details className="fold sc-fold">
                <summary>
                  {ref ? `${ref.name} tees · ${yds(ref.yards)} yds · par ${ref.par ?? l.par ?? "–"}${ref.slope ? ` · slope ${ref.slope}` : ""}` : `${l.tees.length} tees`}
                </summary>
              <table className="sc-tees">
                <thead>
                  <tr><th>Tee</th><th>Yards</th><th>Par</th><th>Rating</th><th>Slope</th></tr>
                </thead>
                <tbody>
                  {l.tees.map((t) => (
                    <tr key={`${t.name}-${t.gender}`} aria-current={t === ref}>
                      <td>{teeName(t)}</td>
                      <td>{yds(t.yards)}</td>
                      <td>{t.par ?? l.par ?? "–"}</td>
                      <td>{t.rating ?? "–"}</td>
                      <td>{t.slope ?? "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="fine">Slope: 113 is an average course; higher plays harder.</p>
              </details>
            ) : (
              <p className="fine">No tee details{l.par ? `; par ${l.par}` : ""}.</p>
            )}
            {holes.length > 0 && (
              <details className="fold sc-holes">
                <summary>Hole by hole{showYards && ref ? ` · ${ref.name} tees` : ""}</summary>
                <table>
                  <thead>
                    <tr><th>Hole</th><th>Par</th><th>Hcp</th>{showYards && <th>Yards</th>}</tr>
                  </thead>
                  <tbody>
                    {holes.map((h) => (
                      <tr key={h.n}>
                        <td>{h.n}</td>
                        <td>{h.par}</td>
                        <td>{h.hcp ?? "–"}</td>
                        {showYards && <td>{yardsAt(h) ?? "–"}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </div>
        );
      })}
      <p className="fine">
        Data: <a href="https://opengolfapi.org" target="_blank" rel="noopener">OpenGolfAPI</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>
      </p>
    </>
  );
}
