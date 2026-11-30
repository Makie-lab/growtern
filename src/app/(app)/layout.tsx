import AppShell from "@/components/app/AppShell";
import { placeholderMode, studyMode } from "@/lib/study/settings";

// STUDY_MODE is read when a page is requested, not when the app is built.
export const dynamic = "force-dynamic";

/** Feature app: home hub, Questionnaire A, career path, account (and experts when STUDY_MODE=off). */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell studyMode={studyMode()} placeholder={placeholderMode()}>
      {children}
    </AppShell>
  );
}
