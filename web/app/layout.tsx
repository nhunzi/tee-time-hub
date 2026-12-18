import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Public_Sans } from "next/font/google";
import Link from "next/link";
import MastNav from "@/components/MastNav";
import { CourseNamesProvider } from "@/components/CourseNames";
import { coursesIn } from "@/lib/courses";
import { REGIONS } from "@/lib/regions";
import "./globals.css";

// Two typefaces: Bricolage Grotesque for names and headlines, Public Sans for everything read quickly.
// (The --serif variable name is kept from the earlier design; it now holds the headline face.)
const serif = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--serif" });
const sans = Public_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font" });

export const metadata: Metadata = {
  title: "518 Tee Times",
  description: "Every public golf course in New York's Capital Region: price, tee times, drive and weather, then book with the course.",
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
};

// viewportFit "cover" lets bars pinned to the bottom lift above the iPhone's rounded corners and home bar.
export const viewport: Viewport = { themeColor: "#f6f8f4", viewportFit: "cover" };

// Names and towns only (a few KB), for instant course loading screens.
const NAMES = Object.fromEntries(REGIONS.flatMap((r) => coursesIn(r.key)).map((c) => [c.id, { name: c.name, city: c.city }]));

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <header className="masthead">
          <div className="masthead-in">
            <Link href="/" className="wordmark" aria-label="518 Tee Times, home">
              <span className="mark">518</span>
              <span className="word">Tee Times</span>
            </Link>
            <MastNav />
          </div>
        </header>
        <main>
          <CourseNamesProvider names={NAMES}>{children}</CourseNamesProvider>
        </main>
        <footer className="foot">
          <div className="foot-in">
            <p>
              Rates from each course&apos;s own website. Weather from the National Weather Service. Book opens the course&apos;s own
              booking page; we never add fees.
            </p>
            <nav>
              <Link href="/alerts">Alerts</Link>
              <Link href="/about">About</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/privacy">Privacy</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
