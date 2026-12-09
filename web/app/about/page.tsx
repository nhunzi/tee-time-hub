export const metadata = { title: "About · 518 Tee Times" };

export default function About() {
  const email = process.env.CONTACT_EMAIL; // set in Vercel; kept out of the public repo
  return (
    <div className="prose">
      <h1>About</h1>
      <p>
        518 Tee Times is built by Nick, a golfer in Glenville, because finding where to play shouldn&apos;t mean checking ten course
        websites in the group chat. It covers every public course in New York&apos;s Capital Region, from the big names to the
        phone-only nines.
      </p>
      <h2>How courses are ordered</h2>
      <ul>
        <li>Recommended weighs price, drive time, weather at your tee time, and whether you can book online. Nobody can pay to rank higher.</li>
        <li>Any paid feature will always be labeled and shown apart from the list.</li>
        <li>Courses closed for the season go to the bottom.</li>
      </ul>
      <h2>Where the information comes from</h2>
      <ul>
        <li>Rates come from each course&apos;s own website, with the date we checked. If a course hasn&apos;t posted rates, we say so instead of guessing.</li>
        <li>Weather is from the National Weather Service.</li>
        <li>Booking always happens with the course: its own booking page or its phone. We never resell tee times or add fees.</li>
      </ul>
      <h2>For courses</h2>
      <p>
        Something wrong about your course? Want your deals, events or live tee times shown?{" "}
        {email ? (
          <>Email <a href={`mailto:${email}`}>{email}</a> and it&apos;s fixed within 2 business days.</>
        ) : (
          <>Contact details are coming soon.</>
        )}
      </p>
    </div>
  );
}
