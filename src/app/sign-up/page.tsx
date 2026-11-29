import { Suspense } from "react";
import AuthShell from "@/components/account/AuthShell";
import AccountForm from "@/components/account/AccountForm";

export default function SignUpPage() {
  return (
    <AuthShell title="Create your account" subtitle="Take Questionnaire A, see your readiness ranking, and keep your results in one place.">
      <Suspense>
        <AccountForm mode="sign-up" />
      </Suspense>
    </AuthShell>
  );
}
