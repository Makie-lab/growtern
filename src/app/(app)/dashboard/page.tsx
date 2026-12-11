import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ClipboardCheck, Mail, MailWarning, PencilLine } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CareerPathCard from "@/components/assessment/CareerPathCard";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import TestSessions from "@/components/assessment/TestSessions";
import ProfileForm from "@/components/account/ProfileForm";
import ResendVerification from "@/components/account/ResendVerification";
import ConsultationList from "@/components/experts/ConsultationList";
import { requireAccount } from "@/lib/account";
import { getCareerProfile } from "@/lib/careerProfile";
import { getDb } from "@/server/db";
import { listAttempts, listDrafts } from "@/server/assessments";
import { listLearnerRequests } from "@/server/guidance";
import { pathwayById, pathways } from "@/data/assessment/pathways";

export const metadata: Metadata = { title: "My account — Growtern" };

const createdRecently = (iso: string) => Date.now() - new Date(iso).getTime() < 15 * 60 * 1000;

export default async function DashboardPage() {
  const account = await requireAccount("/dashboard");
  if (account.role === "expert") redirect("/expert");
  if (account.role === "admin" || account.role === "reviewer") redirect("/admin");

  const db = await getDb();
  const [attempts, drafts, profile, requests] = await Promise.all([
    listAttempts(db, account.id),
    listDrafts(db, account.id),
    getCareerProfile(account.id),
    listLearnerRequests(db, account.id),
  ]);
  const { latest, combined } = profile;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Personal account"
        title={`Hi, ${account.fullName?.split(" ")[0] ?? "there"}`}
        description="Your profile, test history and identified career path."
      />

      {!account.emailVerified && (
        <section className="glass-card p-5 flex flex-col sm:flex-row sm:items-center gap-4 border-amber-500/40">
          <MailWarning size={26} className="text-amber-600 flex-shrink-0" />
          <div className="flex-1">
            <h2 className="font-semibold text-sm">Confirm your email to save assessments</h2>
            <p className="text-xs opacity-65">We sent a link to {account.email}. It expires after 24 hours.</p>
          </div>
          <ResendVerification />
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-6 min-w-0">
          {drafts.length > 0 && (
            <section className="glass-card p-5">
              <h2 className="font-semibold mb-3 flex items-center gap-2"><PencilLine size={16} /> Unfinished tests</h2>
              <ul className="space-y-2 text-xs">
                {drafts.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3">
                    <span className="truncate">
                      {d.pathways.length === 4 ? "Full assessment" : d.pathways.map((p) => pathwayById[p].name).join(" + ")}
                      <span className="opacity-50"> · {d.answered} answered</span>
                    </span>
                    <Link href={`/assessment/take?pathways=${d.pathways.join(",")}`} className="btn-secondary text-[11px] px-3 py-1.5">
                      Resume <ArrowRight size={12} />
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="text-[10px] opacity-45 mt-3">Drafts are saved to your account, so you can continue on any device.</p>
            </section>
          )}

          {combined ? (
            <CareerPathCard result={combined} heading="Career path across your latest results" />
          ) : (
            <div className="glass-card p-8 text-center">
              <ClipboardCheck size={32} className="mx-auto mb-3 opacity-50" />
              <h2 className="text-lg font-semibold mb-1">No tests yet</h2>
              <p className="text-sm opacity-60 mb-5">Take one pathway (50 items) or all four (200 items) to identify your career path.</p>
              <Link href="/assessment" className="btn-primary text-sm">
                Start the assessment <ArrowRight size={16} />
              </Link>
            </div>
          )}

          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {pathways.map((p) => {
              const r = latest[p.id];
              return (
                <Link key={p.id} href={`/assessment/take?pathways=${p.id}`} className="glass-card p-4 glass-hover">
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center mb-2" style={{ background: `${p.color}1f`, color: p.color }}>
                    <PathwayIcon icon={p.icon} size={16} />
                  </span>
                  <p className="text-xs font-semibold">{p.name}</p>
                  {r ? (
                    <p className="text-[11px] opacity-60 tabular-nums">{r.ahpScore}/100 · {r.level}</p>
                  ) : (
                    <p className="text-[11px] opacity-40">Not taken yet</p>
                  )}
                </Link>
              );
            })}
          </section>

          <TestSessions attempts={attempts} title="Test history" />
        </div>

        <aside className="space-y-6">
          <ProfileForm
            email={account.email}
            isNewAccount={createdRecently(account.createdAt)}
            initial={{
              userType: account.userType,
              schoolOrCompany: account.schoolOrCompany ?? "",
              city: account.city ?? "",
            }}
          />

          <section className="glass-card p-5">
            <h2 className="font-semibold mb-3 flex items-center gap-2"><Mail size={16} /> Expert requests</h2>
            <ConsultationList requests={requests} viewer="learner" />
            <p className="text-[11px] opacity-50 mt-3">
              <Link href="/experts" className="underline">Browse verified experts</Link>
            </p>
          </section>
          <p className="text-[10px] opacity-45">
            <Link href="/privacy" className="underline">Privacy notice</Link> · To access, correct or delete your data, contact the administrator.
          </p>
        </aside>
      </div>
    </div>
  );
}
