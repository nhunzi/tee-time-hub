export const metadata = { title: "About · 518 Tee Times" };

// About the app first, with who built it right under the opening line (people skim).
export default function About() {
  const email = process.env.CONTACT_EMAIL; // set in Vercel; kept out of the public repo
  return (
    <div className="about">
      <h1>About</h1>
      <p className="about-lede">
        518 Tee Times puts every public course in New York&apos;s Capital Region on one screen: open tee times, prices, drive time and
        weather, with a button to book on the course&apos;s own page.
      </p>

      <div className="about-me">
        <img src="/nick-thumb.jpg" alt="Nick on a golf course" width={112} height={112} />
        <p>
          <b>Built by Nick</b>, a golfer from Burnt Hills, New York, so planning a round doesn&apos;t mean checking every
          course&apos;s tee sheet one by one.
        </p>
      </div>

      <section className="about-block">
        <h2>What you can count on</h2>
        <ul className="about-list">
          <li>
            <b>Real prices.</b> From each course&apos;s own published rates, with the date checked. No rates posted means it says so.
          </li>
          <li>
            <b>No fees.</b> You book directly with the course.
          </li>
          <li>
            <b>Rankings aren&apos;t for sale.</b> Anything paid is labeled and kept apart from the list.
          </li>
        </ul>
      </section>

      <section className="about-block">
        <h2>Sources</h2>
        <p>Rates from course websites. Weather from the National Weather Service. Photos and reviews from Google.</p>
      </section>

      <section className="about-block about-courses">
        <h2>Run a course?</h2>
        <p>
          Something wrong, or want your deals or tee times shown?{" "}
          {email ? (
            <>
              Email <a href={`mailto:${email}`}>{email}</a>.
            </>
          ) : (
            <>Contact details are coming soon.</>
          )}
        </p>
      </section>

    </div>
  );
}
