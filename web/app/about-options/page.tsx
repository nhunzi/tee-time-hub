// TEMPORARY: About page options for Nick to compare. Not linked anywhere; delete after picking.
const EMAIL = "nickhunzi8@gmail.com";

export default function Options() {
  return (
    <div className="opts">
      {/* A. A short note */}
      <section id="A" className="opt">
        <div className="optA">
          <h1>About</h1>
          <div className="a-head">
            <img src="/nick-thumb.jpg" alt="" />
            <div>
              <b>Nick Hunziker</b>
              <span>Burnt Hills, NY</span>
            </div>
          </div>
          <p>Hey, I&apos;m Nick.</p>
          <p>
            Every week someone in my group says &ldquo;let&apos;s play Saturday,&rdquo; and then nobody wants to be the one who opens eight
            tee sheets to find a time. So I built this.
          </p>
          <p>
            It&apos;s free. You still book with the course like you always would. I&apos;m just saving you the tabs.
          </p>
          <p>
            Something look wrong? Run a course and want to talk? Email me at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
          </p>
          <p className="a-sign">Nick</p>
        </div>
      </section>

      {/* B. Questions people actually ask */}
      <section id="B" className="opt">
        <div className="optB">
          <h1>About</h1>
          <dl>
            <dt>Who made this?</dt>
            <dd>
              <img src="/nick-thumb.jpg" alt="" />
              Me, Nick. I&apos;m a golfer in Burnt Hills and got tired of checking every course&apos;s tee sheet one by one.
            </dd>
            <dt>Is it free?</dt>
            <dd>Yes. No fees, no account needed. You book on the course&apos;s own site.</dd>
            <dt>Where do the prices come from?</dt>
            <dd>Each course&apos;s own website, with the date I checked. If a course doesn&apos;t post rates, it says so.</dd>
            <dt>Can a course pay to be listed first?</dt>
            <dd>No. If anything is ever paid, it&apos;s labeled and kept out of the list.</dd>
            <dt>I run a course. Who do I talk to?</dt>
            <dd>
              Me. <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </dd>
          </dl>
        </div>
      </section>

      {/* C. Scorecard */}
      <section id="C" className="opt">
        <div className="optC">
          <h1>About</h1>
          <p className="c-lede">Every public course around Albany, Saratoga and Schenectady, in one place.</p>
          <table>
            <tbody>
              <tr>
                <th>Courses</th>
                <td>41 public courses</td>
              </tr>
              <tr>
                <th>Cost to you</th>
                <td>$0. No booking fees, ever</td>
              </tr>
              <tr>
                <th>Booking</th>
                <td>On the course&apos;s own site or phone</td>
              </tr>
              <tr>
                <th>Prices</th>
                <td>From each course&apos;s website, date checked</td>
              </tr>
              <tr>
                <th>Weather</th>
                <td>National Weather Service</td>
              </tr>
              <tr>
                <th>Paid placement</th>
                <td>Never</td>
              </tr>
            </tbody>
          </table>
          <div className="c-me">
            <img src="/nick-thumb.jpg" alt="" />
            <p>
              Made by Nick, a golfer in Burnt Hills. Questions, fixes or you run a course:{" "}
              <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </p>
          </div>
        </div>
      </section>

      {/* D. Photo first, two lines */}
      <section id="D" className="opt">
        <div className="optD">
          <img src="/nick-thumb.jpg" alt="" />
          <h1>I&apos;m Nick. I made this.</h1>
          <p>
            I play golf around Burnt Hills and got sick of opening every course&apos;s tee sheet to find a Saturday time. Now it&apos;s all on
            one screen. Free, and you book with the course.
          </p>
          <p className="d-mail">
            Say hi or tell me what&apos;s wrong: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          </p>
        </div>
      </section>
    </div>
  );
}
