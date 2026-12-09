import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { expertsUnlockedForVisitor } from "@/lib/study/experts-access";

// STUDY_MODE is read when a page is requested, not when the app is built.
export const dynamic = "force-dynamic";

/**
 * Shared shell of the free-resources website: explore and category pages. The Experts link
 * shows once the signed-in respondent has submitted Questionnaire A (always when STUDY_MODE=off).
 */
export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hideExperts = !(await expertsUnlockedForVisitor());
  return (
    <>
      <Navbar studyMode={hideExperts} />
      {children}
      <Footer studyMode={hideExperts} />
    </>
  );
}
