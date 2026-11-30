import { Suspense } from "react";
import AuthShell from "@/components/account/AuthShell";
import AccountForm from "@/components/account/AccountForm";
import PlaceholderBanner from "@/components/PlaceholderBanner";
import { placeholderMode } from "@/lib/study/settings";

// PLACEHOLDER_MODE is read when the page is requested.
export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Take Questionnaire A, see your readiness ranking, and keep your results in one place."
      banner={placeholderMode() ? <PlaceholderBanner /> : undefined}
    >
      <Suspense>
        <AccountForm mode="sign-up" />
      </Suspense>
    </AuthShell>
  );
}
