import type { Metadata, Viewport } from "next";
import { Fraunces, Libre_Franklin } from "next/font/google";
import Link from "next/link";
import MastNav from "@/components/MastNav";
import "./globals.css";

// Two typefaces: Fraunces (a warm serif) for names and headlines, Libre Franklin for everything read quickly.
const serif = Fraunces({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--serif" });
const sans = Libre_Franklin({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font" });

export const metadata: Metadata = {
  title: "518 Tee Times",
  description: "Every public golf course in New York's Capital Region: price, tee times, drive and weather, then book with the course.",
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
};

export const viewport: Viewport = { themeColor: "#10302a" };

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
        <main>{children}</main>
        <footer className="foot">
          <div className="foot-in">
            <p>
              Rates from each course&apos;s own website. Weather from the National Weather Service. Book opens the course&apos;s own
              booking page; we never add fees.
            </p>
            <nav>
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
