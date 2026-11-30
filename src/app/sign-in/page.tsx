import { Suspense } from "react";
import AuthShell from "@/components/account/AuthShell";
import AccountForm from "@/components/account/AccountForm";
import PlaceholderBanner from "@/components/PlaceholderBanner";
import { PLACEHOLDER_PASSWORD, placeholderMode } from "@/lib/study/settings";

// PLACEHOLDER_MODE is read when the page is requested.
export const dynamic = "force-dynamic";

export default function SignInPage() {
  const banner = placeholderMode() ? (
    <PlaceholderBanner>
      <p className="mt-1">
        Sign in as <code>respondent01@placeholder.invalid</code> to <code>respondent54@placeholder.invalid</code> with the password{" "}
        <code>{PLACEHOLDER_PASSWORD}</code>.
      </p>
    </PlaceholderBanner>
  ) : undefined;
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your GrowTern account." banner={banner}>
      <Suspense>
        <AccountForm mode="sign-in" />
      </Suspense>
    </AuthShell>
  );
}
