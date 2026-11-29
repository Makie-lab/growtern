import { Suspense } from "react";
import AuthShell from "@/components/account/AuthShell";
import AccountForm from "@/components/account/AccountForm";

export default function SignInPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your GrowTern account.">
      <Suspense>
        <AccountForm mode="sign-in" />
      </Suspense>
    </AuthShell>
  );
}
