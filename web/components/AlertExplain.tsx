// What each kind of alert does, shown as the text you'd actually get. Used on the
// Alerts page (signed in or not) and under the results. The texts are examples,
// written in the same format the real ones are sent in (lib/alerts.ts).

export const KINDS = {
  watch: {
    name: "Tee time alerts",
    promise: "Booked up? We'll text you the second a time opens at the courses you pick.",
    sample: "518 Tee Times: Eagle Crest, Sat Dec 26\n8:10am just opened for 2. First to book gets it:\n518teetimes.com/o/x7k2",
    button: "Watch a tee time",
  },
  picks: {
    name: "Weekly picks",
    promise: "Tell us the day you play. Two days before, we text you who still has open tee times, and the price.",
    sample: "518 Tee Times: {day}, 2 players\n1. Van Patten 8:10am, 9:40am, 10:20am +4 - $45\n2. Eagle Crest 7:50am, 11:30am - $52\n3. Town of Colonie 12:10pm - $38\nAll open: 518teetimes.com/p/k9m",
    button: "Get weekly picks",
  },
} as const;

// day: the short day name to show in the weekly picks example ("Sun"), so it matches the search.
export function SampleText({ kind, day = "Sat" }: { kind: keyof typeof KINDS; day?: string }) {
  return (
    <figure className="al-sample">
      <div className="sms-preview">{KINDS[kind].sample.replace("{day}", day)}</div>
      <figcaption>Example text</figcaption>
    </figure>
  );
}

export function KindIntro({ kind }: { kind: keyof typeof KINDS }) {
  return (
    <div className="al-intro">
      <p className="al-promise">{KINDS[kind].promise}</p>
      <SampleText kind={kind} />
    </div>
  );
}
