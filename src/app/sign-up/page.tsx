import { Suspense } from "react";
import AuthShell from "@/components/account/AuthShell";
import AccountForm from "@/components/account/AccountForm";
import PlaceholderBanner from "@/components/PlaceholderBanner";
import { placeholderMode, studyPhase } from "@/lib/study/settings";

// PLACEHOLDER_MODE and STUDY_PHASE are read when the page is requested.
export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Give your consent, fill in Part I of Questionnaire A, and create your account. Then you can take the test."
      banner={placeholderMode() ? <PlaceholderBanner /> : undefined}
    >
      <Suspense>
        <AccountForm mode="sign-up" phase={studyPhase()} />
      </Suspense>
    </AuthShell>
  );
}
