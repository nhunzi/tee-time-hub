import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Condensed } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const plex = IBM_Plex_Sans_Condensed({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font" });

export const metadata: Metadata = {
  title: "Tee Time Hub",
  description: "Where to play golf near you today: price, drive, weather, and a button to book.",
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
          Weather: National Weather Service. Prices: course websites where marked, otherwise our estimates.
          Live tee times are not connected yet; Book opens the course&apos;s own booking page.
          <nav>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
