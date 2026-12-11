import Link from "next/link";
import { redirect } from "next/navigation";
import { MailWarning } from "lucide-react";
import AssessmentRunner from "@/components/assessment/AssessmentRunner";
import ResendVerification from "@/components/account/ResendVerification";
import { requireAccount } from "@/lib/account";
import { getDb } from "@/server/db";
import { openDraft } from "@/server/assessments";
import { isPathwayId, pathways as allPathways } from "@/data/assessment/pathways";

export default async function TakeAssessmentPage({
  searchParams,
}: {
  searchParams: Promise<{ pathways?: string; shuffle?: string }>;
}) {
  const { pathways: raw = "", shuffle } = await searchParams;
  const requested = new Set(raw.split(",").filter(isPathwayId));
  const selected = allPathways.filter((p) => requested.has(p.id));
  if (selected.length === 0) redirect("/assessment");

  const query = `pathways=${selected.map((p) => p.id).join(",")}${shuffle === "1" ? "&shuffle=1" : ""}`;
  const account = await requireAccount(`/assessment/take?${query}`);

  if (account.role !== "learner") {
    return (
      <p className="glass-card p-6 text-sm">
        Staff accounts don&apos;t take assessments. <Link href="/" className="underline">Back home</Link>
      </p>
    );
  }
  if (!account.emailVerified) {
    return (
      <div className="glass-card p-8 text-center space-y-3 max-w-lg mx-auto">
        <MailWarning size={30} className="mx-auto text-amber-600" />
        <h1 className="text-lg font-semibold">Confirm your email first</h1>
        <p className="text-sm opacity-70">We sent a link to {account.email}. Your answers are saved to your account, so we need to know the address is yours.</p>
        <ResendVerification />
      </div>
    );
  }

  // The draft lives on the server: it resumes on any device and pins the published versions.
  const draft = await openDraft(await getDb(), account, selected.map((p) => p.id));
  const competencyNames = Object.fromEntries(selected.flatMap((p) => p.competencies.map((c) => [c.id, c.name])));

  return (
    <AssessmentRunner
      pathways={selected.map((p) => ({ id: p.id, name: p.name, color: p.color, icon: p.icon }))}
      draft={draft}
      competencyNames={competencyNames}
      shuffle={shuffle === "1"}
    />
  );
}
