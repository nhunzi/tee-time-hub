export const metadata = { title: "About · 518 Tee Times" };

// Nick's own page: who built this, why, and what it promises. First person on purpose.
export default function About() {
  const email = process.env.CONTACT_EMAIL; // set in Vercel; kept out of the public repo
  return (
    <div className="about">
      <h1 className="about-title">About</h1>
      <section className="about-hero">
        <figure>
          <img src="/nick-lofoten.jpg" alt="Nick standing by the pin on a green, with the sea and mountains behind" width={720} height={900} />
          <figcaption>Lofoten Links, Norway</figcaption>
        </figure>
        <div className="about-intro">
          <h2 className="about-hi">Hi, I&apos;m Nick.</h2>
          <p>I&apos;m a golfer from Burnt Hills, New York.</p>
          <p>
            I built 518 Tee Times so planning a round doesn&apos;t mean checking every course&apos;s tee sheet one by one. Open times,
            prices, drive time and weather for every public course in the Capital Region, on one screen.
          </p>
        </div>
      </section>

      <section className="about-block">
        <h2>What I promise</h2>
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
        <p>Rates from course websites. Weather from the National Weather Service. Photos and reviews from Google. Drive times on OpenStreetMap roads (© OpenStreetMap contributors), at typical speeds without live traffic.</p>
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
