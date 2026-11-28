# Research paper revisions (Phase 1)

*Web-Based Career Pathway Recommendation for BSIT Graduating Students and Fresh Graduates of PUP Quezon City Using
AHP-Weighted Competency Matching.* Prepared November 27, 2026 from `docs/LAPSES.md` (lapses P1–P19).

This list holds **only the changes to make in the manuscript and appendices**. Where a lapse could be closed by
changing the system instead of the paper, the system was changed (part E), so the paper changes stay minimal.
After applying parts A and B, every requirement in the paper maps 1:1 to the system (`docs/TRACEABILITY.md`).

| Part | What | Count | When |
|---|---|---|---|
| A | Required text corrections (the paper contradicts the system, or contains an error) | 6 | Now |
| B | Required additions (rubric and the paper's own promise of full instruments in the appendices) | 2 | Now |
| C | Conditional changes | 3 | When the condition applies |
| D | Recommended wording and format fixes (Low) | 7 | Now, if time allows |
| E | Lapses closed in the system; no paper change needed | 4 | — |

---

## Global term replacements

Search the whole manuscript (Ctrl/⌘+F) for these words and apply the replacements. They cover lapse P1 everywhere
the old architecture is named, not only in 3.1 and 3.5.

| Find | Replace with |
|---|---|
| Next.js front end / Next.js user interfaces | PHP web application / PHP user interfaces |
| serverless scoring engine | stored-procedure scoring engine |
| Supabase PostgreSQL database / Supabase | Microsoft SQL database (Azure SQL Database) |
| PostgreSQL | Microsoft SQL (T-SQL) |
| Vercel (if named as the host) | Keep "Vercel" only for the web application; the database is Azure SQL Database |

---

## A. Required text corrections

**A1. Chapter 3, Section 3.1 (Developmental Design)** — lapse P1 (High)

| Replace | With |
|---|---|
| "The Next.js front end shows the consent screens, Questionnaire A, the results, and the learning resources." | "The PHP web application shows the consent screens, Questionnaire A, the results, and the learning resources." |
| "The scoring engine reads …" (first words of the sentence) | "The scoring engine, a set of stored procedures in the Microsoft SQL database, reads …" (rest of the sentence unchanged) |
| "The Supabase PostgreSQL database stores the data in encrypted form." | "The Microsoft SQL database (Azure SQL Database) stores the data in encrypted form, with Transparent Data Encryption at rest and TLS in transit." |

The sentence "these are computed once by the researchers" stays: the researchers compute the weights and
Consistency Ratios once by running the procedure `sp_build_model` before data collection (lapse P19, part E).

**A2. Chapter 3, Section 3.5, Phase 1, Step 6** — lapse P1 (High)

| Replace | With |
|---|---|
| "The Supabase PostgreSQL database, the serverless scoring engine, and the Next.js user interfaces are built and deployed." | "The Microsoft SQL database, the stored-procedure scoring engine, and the PHP user interfaces are built and deployed." |

**A3. Appendix F (Questionnaire C), Section 6, sample profile P03 table** — lapse P2 (High, calculation error)

| Row | Replace | With |
|---|---|---|
| Equal-weight rank | 1, 2, 3, 4 | **1, 3, 2, 4** |
| d (expert rank − equal-weight rank) | 0, −2, 1, 1 | **0, −1, 0, 1** |
| Σd² | 6 | **2** |
| ρ<sub>EW</sub> | 0.40 | **0.80** |

Add after the table: "Equal weights do not depend on the job postings, so this row is computed from the card:
SD 3.65, TS 2.46, SA 3.30, Data 2.40." The AHP and direct-rating rows stay as illustrations. The system's
scoring-engine check reproduces these values (tests T7–T9).

**A4. Chapter 3, Section 3.5, Phase 3, Step 4** — lapse P6 (Medium)

| Replace | With |
|---|---|
| "export the anonymized records" | "export the pseudonymized records" |

Records keyed by UUID are pseudonymized; the consent form already says so.

**A5. Appendix E (Questionnaire B), Section 4** — lapse P10 (Low, error)

| Replace | With |
|---|---|
| "(10 to 18, depending on the panel size)" | "(11 to 18, depending on the panel size)" |

With eight experts the smallest set is 3 + 4 + 4 = 11 profiles.

**A6. Tie rules — Chapter 3, Section 3.6.6 and Appendix F, Section 4, item 7** — lapses P8, P9 (Medium)

Add one sentence to each place. The system already applies these rules; without them the paper does not say how the
recommended pathway or the top-1 agreement is decided when scores tie.

| Where | Add |
|---|---|
| 3.6.6, after the paragraph that defines S<sub>p</sub> and the Readiness Ranking | "Match scores are compared at six decimal places; pathways with equal scores share the average rank, and the first of them in the order Software Development, Technical Support, Systems Analysis, Data is shown as the recommended pathway." |
| Appendix F, Section 4, item 7, after the 1/t rule | "If the system's top score is also shared by s pathways, the credit is the number of pathways that are top-ranked by both the system and the experts, divided by s × t." |

---

## B. Required additions

**B1. Database design (new subsection 3.7 and new Appendix G)** — lapse P4 (High; graded by the rubric)

1. Add to Chapter 3 a short subsection **3.7 Database Design**: "The system stores its data in a Microsoft SQL
   database of 41 tables in third normal form, linked by 53 foreign keys and protected by primary-key, unique,
   default, and check constraints that enforce the rules of this chapter. All writes go through stored procedures and
   all reads through views; the web application's database account may only execute the procedures and read the
   views. The Logical Model Report, the Data Dictionary Report, and the explanation of each stored procedure are in
   Appendix G."
2. Insert as **Appendix G**: `docs/LMR.pdf` (entity-relationship diagrams, relational schema, relationship types,
   normalization), `docs/DDR.pdf` (data dictionary) and `docs/Stored_Procedures.pdf` (procedure explanations).

**B2. Job Posting Extraction Sheet and L<sub>fw</sub> table (new Appendix H)** — lapse P13 (Medium)

Section 3.4 says the full instruments are in the appendices, but the Extraction Sheet and the framework levels are
not. Insert as **Appendix H**:
1. The Job Posting Extraction Sheet: the columns of `docs/templates/postings.csv` and `docs/templates/posting_codes.csv`
   (posting reference, pathway, portal, title, keyword, entry rule, employer, city, access date, posting date, saved
   file, BPO flag; then per competency the code 2/1/0, the stated phrase and the stated level).
2. The L<sub>fw</sub> table: the 22 competencies with the level (2–4) and source (O*NET / SFIA / NICE) that the two
   researchers assign on the system's Weights page. The current values are drafts; fill in the final ones.

---

## C. Conditional changes

**C1. Data processors in the consent form (Appendix D, "Who has access") and Chapter 2, Data Privacy** — lapse P7 (Medium)

*Apply only if the real responses are stored online* (Azure SQL Database, see `docs/DATABASE_OPTIONS.md`). If the data
stay on the researchers' computer, no change is needed. Add: "The data are hosted by Microsoft Azure (database) and
Vercel (web application) as personal information processors, under their data processing terms."

**C3. Google Form (only if it is used for a pilot test)** — Phase 5 (`docs/GFORM_ALIGNMENT.md`, option B)

The paper says the web system administers Questionnaire A, which matches the system, so a Google Form needs no paper
change as long as it is not used to collect study data. If the rebuilt form is used for a pilot test, add to 3.5,
before Phase 2: "Before data collection, Questionnaire A was reproduced in Google Forms for a pilot test with [n]
respondents who are not part of the sample; their responses were used only to check the clarity of the items and were
not included in the analysis."

**C2. Chapters 4 and 5, and the population** — lapse P3 (High, after data collection)

Write Chapter 4 (Results) and Chapter 5 (Summary, Conclusions, Recommendations) from the system's Analysis page and
CSV exports, and replace "assumed, to be confirmed" (98 + 95) with the registrar's counts.

---

## D. Recommended wording and format fixes (Low)

| # | Where | Change | Lapse |
|---|---|---|---|
| D1 | 3.6.9 | "Since ρ<sub>k</sub> can take only 11 values" → "Since ρ<sub>k</sub> can take only 11 values when there are no ties" | P15 |
| D2 | Ch. 1 Hypotheses; 3.6.11 | Write Ho3 as "μ<sub>SUS</sub> ≤ 68" (Ha3: μ<sub>SUS</sub> > 68) instead of "the mean … is not significantly higher"; same style for Ho1 (median ρ = 0) and Ho2 | P16 |
| D3 | 3.5 Phase 1 Step 1 | "110 code pairs (5 postings × 22 competencies)" → "110 code pairs (5 postings per pathway, each coded for its own 5 or 6 competencies)" | P12 |
| D4 | App. E Sections 2 and 3 item 9 | Add: "with 11 to 13 profiles (seven or eight experts), about 55 to 104 minutes" | P11 |
| D5 | 3.6.4 | After "1,000 resamples", add "with a recorded random seed" | P14 |
| D6 | Tables 3.1, 3.2, 3.4 | Widen the first column so the headers read "Level", "Code", "Rating" | P17 |
| D7 | References | Remove the spaces inside six URLs: Cheng (2022) "HCT-07.pdf"; SciPy (2026a) "https://"; SciPy (2026b) "wilcoxon.html"; Heinrich-Heine (2023) "Fakultaeten"; Illowsky & Dean (2023) "https://openstax…"; TechPoint (2024a) "wp-content" | P18 |

---

## E. Lapses closed in the system (no paper change)

| Lapse | Paper says | What the system now does |
|---|---|---|
| P5 "stored in encrypted form" does not say how | Data are stored encrypted | Every configuration encrypts: Transparent Data Encryption at rest (on by default in Azure SQL; the installer turns it on for SQL Server 2022 with an AES-256 key) and TLS for every connection (`DB_ENCRYPT=yes`). Revision A1 names the mechanism in one clause. |
| P19 weights "computed once by the researchers" | Researchers compute weights and CRs once, before data collection | The researchers run `sp_build_model` once on the Weights page; the model locks itself at the first submission. Consistent as written. |
| Normality and ICC interval | Shapiro-Wilk decides between the t-test and Wilcoxon; ICC(1,k) is reported | The database now computes Shapiro-Wilk W and p (`vw_sus_normality`) and the 95% CI of ICC(1,k) (`vw_expert_icc`); both match SciPy to four decimals. The statistical software named in 3.5 still produces the reported values. |
| Readiness before data collection | Phase 1 is finished before Phase 2 starts | The researcher dashboard shows a checklist (`vw_collection_readiness`): real postings, kappa ≥ 0.61, final L<sub>fw</sub>, model from real postings, CRs, verified resources, demo data removed, model lock. |

Checked and found correct (no change): the power figures, the margins of error, n = 129 with the finite population
correction, the binomial figures, the 42%–75% Wilson interval, the standard errors, the block plans for 5–8 experts,
the P03 expert means and ranks, the SUS formula and example, W = Q/60, and the in-text citations.
