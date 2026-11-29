import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { studyMode } from "@/lib/study/settings";

// STUDY_MODE is read when a page is requested, not when the app is built.
export const dynamic = "force-dynamic";

/** Shared shell of the free-resources website: explore and category pages. */
export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hideExperts = studyMode();
  return (
    <>
      <Navbar studyMode={hideExperts} />
      {children}
      <Footer studyMode={hideExperts} />
    </>
  );
}
