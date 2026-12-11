import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import { PRIVACY_NOTICE_VERSION } from "@/server/identity";

export const metadata: Metadata = { title: "Privacy notice — Growtern" };

const SECTIONS: [string, string[]][] = [
  [
    "What we collect",
    [
      "Account: your name, email address, password (stored only as a one-way hash), learner type, school or company and city.",
      "Assessments: the answers you select, flagged questions, start and submit times, and the scores and career fits we calculate.",
      "Consultations: the expert you contact, your message, the session mode and the request status.",
      "Security records: sign-in sessions and an audit log of who opened which report.",
    ],
  ],
  [
    "Why we use it",
    [
      "To score your assessment with the published AHP model, show your strengths and gaps, and suggest careers and learning resources.",
      "To pass your consultation request to the expert you chose, and send you emails about your result and requests.",
      "Career-fit scores are guidance for exploration. They are not a hiring decision, a promise of employment or a certification.",
    ],
  ],
  [
    "Who can see it",
    [
      "You can see all of your own records.",
      "An expert sees a request you send them. They see an assessment result only if you choose to share it, and only until you revoke the share.",
      "Administrators manage accounts and content. They have no default access to your answers or results.",
      "Platform reports use de-identified totals and hide any group smaller than 10 people.",
      "Learning resources are external websites. Opening a link sends none of your assessment data to that site.",
    ],
  ],
  [
    "How long we keep it",
    [
      "Unfinished drafts: 30 days without activity. Delivered email records: 30 days.",
      "Profiles, results and consultations: 24 months after your last activity. Audit history: 12 months.",
      "These are proposed pilot periods and are reviewed by the privacy lead before launch.",
    ],
  ],
  [
    "Your rights (Republic Act No. 10173, Data Privacy Act of 2012)",
    [
      "You may ask to access, correct or delete your data, object to processing, or withdraw consent. Contact the Growtern administrator from the email on your account.",
      "Corrections never silently rewrite a submitted result. If a result is disputed, it is reviewed against the content and model versions it was scored with.",
      "You may also file a complaint with the National Privacy Commission.",
    ],
  ],
  [
    "How we protect it",
    [
      "Passwords are hashed with scrypt, sessions are random tokens stored only as hashes, and every record is checked against its owner on the server.",
      "Hosted deployments use HTTPS, an encrypted private database and encrypted off-host backups.",
    ],
  ],
];

export default function PrivacyPage() {
  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader eyebrow={`Notice version ${PRIVACY_NOTICE_VERSION}`} title="Privacy" accent="notice" description="How Growtern handles your personal data." />
      {SECTIONS.map(([title, items]) => (
        <section key={title} className="glass-card p-6">
          <h2 className="font-semibold mb-3">{title}</h2>
          <ul className="list-disc pl-5 space-y-2 text-sm leading-relaxed opacity-80">
            {items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
