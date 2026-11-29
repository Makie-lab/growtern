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

### R12. "Complete" responses for the profile cards (App. F, Section 5)

The system draws profile cards from responses with all five parts answered (Parts I to V) whose owners ticked the optional expert-review box. If "complete submissions" in App. F means Parts I to IV only, the command has an option for that (`--include-submitted`). State which one applies.

### R13. Hosting (App. D, "Who has access"), only if the study is hosted

Before hosting, add one sentence that names the providers that store or process the data (for example the database host and the website host), and that they act only on the researchers' instructions. The local system uses no outside provider: no fonts, scripts or e-mail services are loaded from other sites.
