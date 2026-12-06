import AppShell from "@/components/app/AppShell";
import { getAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { expertsUnlockedFor } from "@/lib/study/experts-access";
import { placeholderMode } from "@/lib/study/settings";

// STUDY_MODE is read when a page is requested, not when the app is built.
export const dynamic = "force-dynamic";

/**
 * Feature app: home hub, Questionnaire A, career path, account, and the experts once the
 * respondent has submitted Questionnaire A (always when STUDY_MODE=off).
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const account = await getAccount();
  const showExperts = await expertsUnlockedFor(await getDb(), account?.accountId);
  return (
    <AppShell showExperts={showExperts} placeholder={placeholderMode()}>
      {children}
    </AppShell>
  );
}
