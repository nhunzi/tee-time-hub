export const metadata = { title: "Privacy Policy · 518 Tee Times" };

export default function Privacy() {
  return (
    <div className="prose">
      <h1>Privacy Policy</h1>
      <p className="muted">Last updated December 18, 2026</p>
      <p>There are no accounts on 518 Tee Times, and we don&apos;t ask for your name or payment details. We only ask for a phone number or email address if you sign up for weekly picks.</p>
      <h2>What we use</h2>
      <ul>
        <li>Your search (day, time, players, price, starting point) is in the page address so results can load. We don&apos;t keep a history of searches.</li>
        <li>If you tap &quot;Use my location&quot;, your browser shares your approximate position with this page to measure drive times. It is rounded and placed in the page address; we don&apos;t store it unless you save that search for weekly picks.</li>
        <li>Our host, Vercel, keeps standard server logs (such as IP address and pages requested) for security and reliability.</li>
      </ul>
      <h2>Weekly picks</h2>
      <p>
        If you sign up, we keep your mobile number (or email address) and the search you saved (day, time, players, price, starting point) to send you one message a week.
        Nothing is sent until you confirm. Reply STOP to a text, or use the link in an email, and we delete your number or address.
      </p>
      <p>
        We don&apos;t sell or share your mobile number or opt-in information with anyone for their marketing.
        Texts are sent through Twilio and emails through Resend, which process your number or address only to deliver our messages.
      </p>
      <h2>Google Maps</h2>
      <p>
        Maps, photos and reviews are loaded from Google Maps Platform, which receives your IP address and usage when you view them.
        Google&apos;s use of that data is covered by the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a>.
      </p>
      <h2>Booking</h2>
      <p>When you tap Book you leave this site for the course&apos;s booking page. Its own privacy policy applies there.</p>
    </div>
  );
}
