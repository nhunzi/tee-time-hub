export const metadata = { title: "About · 518 Tee Times" };

// Nick's own page: who built this, why, and what it promises. First person on purpose.
export default function About() {
  const email = process.env.CONTACT_EMAIL; // set in Vercel; kept out of the public repo
  return (
    <div className="about">
      <section className="about-hero">
        <figure>
          <img src="/nick-lofoten.jpg" alt="Nick standing by the pin on a green, with the sea and mountains behind" width={720} height={900} />
          <figcaption>13th green, Lofoten Links, Norway</figcaption>
        </figure>
        <div className="about-intro">
          <h1>Hi, I&apos;m Nick.</h1>
          <p>
            I&apos;m a golfer from Schenectady County. Every time someone in the group chat said &ldquo;let&apos;s play Saturday,&rdquo;
            I ended up jumping between course tee sheets, trying to find a time that worked for everyone, at a price that made sense, on a
            day it wasn&apos;t going to rain.
          </p>
          <p>
            So I built 518 Tee Times. Every public course in the Capital Region in one place: open times, price, drive time and weather,
            with a button that books on the course&apos;s own page.
          </p>
        </div>
      </section>

      <section className="about-block">
        <h2>What I promise</h2>
        <ul className="about-list">
          <li>
            <b>Real prices.</b> Rates come from each course&apos;s own website, with the date I checked. If a course hasn&apos;t posted
            them, it says so instead of guessing.
          </li>
          <li>
            <b>No fees.</b> You always book with the course, on its own booking page or by phone. I never resell tee times.
          </li>
          <li>
            <b>Rankings aren&apos;t for sale.</b> Recommended weighs price, drive time, weather at your tee time and online booking.
            Anything paid will be labeled and kept apart from the list.
          </li>
        </ul>
      </section>

      <section className="about-block">
        <h2>Where the information comes from</h2>
        <p>
          Rates from each course&apos;s website. Weather from the National Weather Service. Photos and reviews from Google. Courses
          closed for the season are marked and go to the bottom.
        </p>
      </section>

      <section className="about-block about-courses">
        <h2>Run a course?</h2>
        <p>
          Something wrong about your course, or want your deals, events or tee times shown?{" "}
          {email ? (
            <>
              Email me at <a href={`mailto:${email}`}>{email}</a>. I&apos;ll fix it within 2 business days.
            </>
          ) : (
            <>Contact details are coming soon.</>
          )}
        </p>
      </section>
    </div>
  );
}
