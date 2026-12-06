import type { Metadata } from "next";
// Self-hosted fonts (SIL Open Font License): no request goes to Google, and they work offline.
import "@fontsource/departure-mono/400.css";
import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/400-italic.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/600.css";
import "@fontsource/newsreader/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "GrowTern — Grow Your Internship Career",
  description:
    "GrowTern helps students and aspiring professionals find internships, build skills, and launch careers through mentorship, AHP-weighted competency assessments, and Philippines-based expert guidance.",
  keywords: ["internship", "career", "mentorship", "students", "assessment", "AHP", "Philippines"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="antialiased">{children}</body>
    </html>
  );
}
