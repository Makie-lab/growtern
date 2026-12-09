# Suggested revisions to the paper

These are wording suggestions so that the manuscript and the appendices describe the system as built on branch `research-alignment`. None of them changes the study's objective or method. The research team decides on each one.

## From the Phase 1 check

| # | Where | Suggestion |
|---|---|---|
| R1 | App. F, Section 6 (profile P03) | The equal-weight row does not follow from the card: SD 3.653, TS 2.458, SA 3.300 and DA 2.400 give ranks 1, 3, 2, 4, Σd² = 2 and ρ<sub>EW</sub> = 0.80 (not 0.40). Correct the row or the card. |
| R2 | App. E, Section 4 | "10 to 18" assigned profiles → "11 to 18". |
| R3 | App. E, Sections 2 and 3 (item 9) | Add the rating time for 11 to 13 profiles (seven or eight experts): about 55 to 104 minutes. |
| R4 | Ch. 3, 3.5 Phase 3 Step 4 | "anonymized records … keyed by UUID" → "pseudonymized records … keyed by UUID", as in App. D. |
| R5 | Ch. 3, 3.6.6 and 3.6.9; App. F Section 4 | Add the tie rules below (R9). |
| R6 | Ch. 3, 3.4; App. D | Give pilot testers a pilot version of the consent and keep their records apart (R10). |

Layout: widen the first column of Tables 3.1, 3.2 and 3.4 ("Leve l", "Cod e", "Ratin g"), and check the reference URLs Cheng (2022) "HCT-07 .pdf" and SciPy Community (2026b) "wilco xon.html".

## From the implementation

### R7. Database for local runs (Ch. 3, 3.1 and 3.5 Phase 1 Step 6)

The paper names only Supabase PostgreSQL. Suggested addition:

> During local runs, including the pilot test, the system stores its data in Microsoft SQL Server Express; the hosted system uses Supabase PostgreSQL. Both use the same tables. Answers and results are encrypted by the system with AES-256-GCM before they are stored, and the key is kept outside the database.

The encryption sentence matters because SQL Server Express has no Transparent Data Encryption, so the promise "your answers are stored in encrypted form" (App. D) is kept by the system itself on both databases.

### R8. Account details in the consent (App. D, "Data collected")

"… and the details needed for your system account" → "… and the details needed for your system account (your name, e-mail address and a password, which is stored only in protected form)".

### R9. Tie rules (Ch. 3, 3.6.6, 3.6.4 and 3.6.9; App. F Section 4)

The system already applies these rules:

> Match scores are compared at six decimal places. Pathways with equal match scores share the average of the ranks they occupy (for example, two pathways tied for first both receive rank 1.5) and are listed in the order Software Development, Technical Support, Systems Analysis, Data. Every pathway that shares the best rank is reported as a recommended pathway.

> When two competency gaps have the same weighted size, the gap with the larger weight is listed first; when the weights are also equal, the gaps follow the competency order.

> For top-1 agreement, when s pathways share the system's top rank and t pathways share the experts' top rank, the profile earns (pathways in both groups) / (s × t) as credit.

> In the bootstrap, a resample keeps the same top-weighted competency with the credit (competencies in both groups) / (s × t), where s competencies share the top weight with all postings and t share it in the resample. Weights are compared at six decimal places.

The last rule matters in practice: the Saaty bands of Table 3.6 often give several competencies the same weight. When s competencies share the top weight with all postings, the stability share cannot exceed 1/s, so the paper should report such a tie together with the share.

### R10. Pilot test (Ch. 3, 3.4; App. D)

> Pilot testers use a pilot version of the consent, which asks them to confirm that they take part in the pilot test instead of confirming eligibility. Pilot records are marked as pilot data, are left out of the study data, and are deleted before the main data collection.

The pilot wording used by the system (`src/data/study/consent.ts`) is a draft for the adviser to confirm.

### R11. Withdrawal after data analysis starts (App. D, "Your rights")

App. D already limits the removal of responses to "before data analysis". The system follows it: once the researchers close withdrawals, a respondent can still delete the account, which removes the name and e-mail address, while the answers stay in the study data with no link to the person. Suggested sentence:

> After data analysis has started, you may still delete your account; your name and e-mail address are then removed, and your answers remain in the study data without any link to you.

### R12. "Complete" responses for the profile cards (App. F, Section 1)

Resolved, no change needed: Appendix F §1.1 already says "complete data (Parts I to V)". The system uses only those responses.

### R13. Hosting (App. D, "Who has access"), only if the study is hosted

Before hosting, add one sentence that names the providers that store or process the data (for example the database host and the website host), and that they act only on the researchers' instructions. With the setup in `docs/DEPLOY_VERCEL_NEON.md`, for example: "The system is hosted by Vercel Inc. (website, Singapore region) and Neon (database, on Amazon Web Services in Singapore), which process the data only on the researchers' instructions. Your answers are encrypted before they are stored." With Azure SQL (`docs/DEPLOY_VERCEL_AZURE.md`), name Microsoft Azure (Southeast Asia region) instead of Neon. The local system uses no outside provider: no fonts, scripts or e-mail services are loaded from other sites.

### R14. Questionnaire A follows Appendix D again (December 2026)

In November 2026 the system was changed at the research team's request: the Challenges and Strategies part was removed, Part I moved into account creation, and the grades came before the self-assessment. In December 2026 the team returned to the order of Appendix D, so the system again matches the paper and no change to Chapters 1 and 3 is needed for the order:

1. Account (no student number; account details stored apart from the answers).
2. Informed consent with three boxes: eligibility (required), participation (required), expert review of the anonymized profile (optional).
3. Part I, Demographic Profile.
4. Part II, Challenges and Strategies (C1 to C10, S1 to S10, one "Others" field each; not scored).
5. Part III, Competency Self-Assessment (22 items).
6. Part IV, Academic Grade Intake (17 courses) with the required confirmation that the grades were copied from the official record.
7. Results, then Part V (SUS items 1 to 10 and item 11), which opens only after the results were viewed.

The consent text is the Appendix D wording (`src/data/study/consent.ts`, version `appendix-d-2026-11`). Two additions remain that the paper does not describe yet:

| Where | Change |
| --- | --- |
| Ch. 1 and 3, output of the IPO model and the system description | The results also show the entry-level job roles of the top-ranked pathway (with a tie, of every tied pathway, R9). The roles are the posting title keywords of Table 3.5 and are not ranked against each other, because the weights apply to pathways, not to job titles. If the team keeps this, add "a recommended career pathway with its entry-level job roles" to the output. |
| Ch. 3, data collection | One attempt per account during the study. This is the team's suggestion and is not in the paper yet: add one sentence to the data gathering procedure. |

### R16. Practitioner directory after the results (Ch. 3, system description; App. D)

With STUDY_MODE=on, the Experts page, the experts on the results page and the consultation requests open only after the respondent has submitted Questionnaire A and the results exist. Before that they are hidden, so they cannot shape the scored answers. With STUDY_MODE=off they are always visible.

What the paper needs:

| Where | Change |
| --- | --- |
| Ch. 3, system description | Mention the practitioner directory, grouped by the four pathways, shown after the results. |
| Ch. 3, Questionnaire B | The practitioners in the directory must never be the field experts who rate the profile cards in Questionnaire B. Otherwise a field expert could know a respondent from a consultation, which breaks the blinding of the cards. |
| Ch. 3, method (Part V) | The directory is visible before Part V, so it may raise the SUS ratings and item 11. Either mention this as a limitation or hide the directory until Part V is submitted. |
| App. D, "Data collected" | A consultation request is stored with the account and the message (it is linked to the account, not to the answers). The e-mail sender is a placeholder that sends nothing; once real e-mails are sent, the practitioner receives the respondent's name, e-mail address and message. Add one sentence, or turn requests off during the study. |
| Before the study | The eight profiles in `src/data/experts.ts` are samples (`verified: false`). Replace them with real practitioners who agreed to be listed. |

### R15. Inclusion rules that the candidate list showed to be ambiguous (Ch. 3, 3.5 Phase 1 Step 1)

Screening the November 2026 candidate list (`npm run postings:screen`) found four readings the paper does not settle. Suggested wording, to be fixed before the collection window closes:

| Rule | Ambiguity | Suggested wording |
|---|---|---|
| 2 | "asks for no more than two years of experience" does not say how to read ranges and open minimums ("1–4 years", "2+ years", "0–3 years") | "… or states a minimum of no more than two years of experience" |
| 2(c) | Section 3.5 names Junior, Associate, Trainee and Graduate; titles such as "Service Desk Analyst I", "Technical Support Engineer L1" or "Representative 1" are not covered | State whether numbered entry levels (I, 1, L1, Level I) count as entry-level titles |
| 2(c) | Job portals add their own seniority label ("Entry level") | "The entry-level word must appear in the job title; portal seniority labels are not used" |
| 4, 6 | Postings "for pooling" collect applicants for future openings | "Postings for pooling, which do not advertise a current opening, are excluded" |

Two counts also belong in Chapter 4: the number of candidates dropped under each rule, and, for Technical Support, the share of BPO accounts after the one-third limit. The screening report prints both.

