import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Condensed } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const plex = IBM_Plex_Sans_Condensed({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font" });

export const metadata: Metadata = {
  title: "Tee Time Hub",
  description: "Every public golf course in New York's Capital Region: price, drive time and weather for your tee time, then book with the course.",
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
};

export const viewport: Viewport = { themeColor: "#f4f1e8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={plex.variable}>
      <body>
        <header className="masthead">
          <Link href="/" className="wordmark">Tee Time Hub</Link>
        </header>
        <main>{children}</main>
        <footer className="foot">
          Rates from each course&apos;s own website. Weather from the National Weather Service. Book opens the course&apos;s own
          booking page; we never add fees.
          <nav>
            <Link href="/about">About</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
