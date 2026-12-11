import AuthShell from "@/components/account/AuthShell";
import { getDb } from "@/server/db";
import { tokenNeedsPassword } from "@/server/identity";
import VerifyEmailForm from "./VerifyEmailForm";

export const dynamic = "force-dynamic";

/** The link is confirmed with a POST (button click), so mail scanners that prefetch links can't consume it. */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const needsPassword = await tokenNeedsPassword(await getDb(), token);
  return (
    <AuthShell title="Confirm your email" subtitle="One step before you can save assessments and contact experts.">
      {needsPassword === null ? (
        <p className="glass-card p-6 text-sm max-w-sm">
          This link is invalid, already used or expired. Sign in and use “Resend verification email” on your account page.
        </p>
      ) : (
        <VerifyEmailForm token={token} needsPassword={needsPassword} />
      )}
    </AuthShell>
  );
}
