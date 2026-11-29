# Phase 1: Research alignment check

- Branch: `research-alignment`, created from `main` at `b3bae03`.
- Website: unchanged. This branch adds only this document.
- Checked on 29 November 2026.

## Files checked

| File | Read? |
|---|---|
| Manuscript, Chapters 1 to 3 and References (November 2026) | Yes |
| Appendix D, Questionnaire A (BSIT Graduating Students and BSIT Fresh Graduates) | Yes |
| Appendix E, Questionnaire B (Field Experts) | Yes |
| Appendix F, Questionnaire C (Validation Profiles) | Yes |
| `Job-Posting-Candidate-List-COMBINED.xlsx` (8 sheets) | No. It arrived as unreadable compressed bytes. |
| System on `main` | Yes. Installed, type-checked, built, run locally and tested over HTTP. |

## 1. Verdict

| Question | Answer |
|---|---|
| Are the research files consistent with each other? | Yes, apart from the 6 points in Section 2. The statistics, block plans and the P03 expert ranks were recomputed and match. |
| Is the system on `main` aligned with the research? | No. It runs a different instrument (200 multiple-choice knowledge items) over different pathways (Networking and Cybersecurity instead of Technical Support and Systems Analysis). Its AHP judgments are typed in by hand. It has no grades, consent, Parts I, II and V, required levels, gaps or gap-linked resources (Section 4). |
| Can users create an account? | Yes. Sign-up, sign-in and sign-out work (Section 5). |
| Are accounts private? | No. Typing a user's e-mail signs you in as that user, and a result report opens without signing in (Section 5). |
| Ready for pilot testing or data collection? | No. See Sections 3 and 4. |

## 2. Research files: consistency check

### Points to correct

| # | Where | Finding | Suggested correction |
|---|---|---|---|
| R1 | App. F, Section 6 (profile P03) | The equal-weight row does not follow from the card. Equal weights need no postings, so the card alone gives SD 3.653, TS 2.458, SA 3.300 and DA 2.400. The ranks are 1, 3, 2, 4, not 1, 2, 3, 4. Then Σd² = 2 and ρ<sub>EW</sub> = 0.80, not 0.40. | Correct the equal-weight rank row, its d row and ρ<sub>EW</sub>, or change the card values. The AHP and direct-rating rows can stay "illustrative" because they need the postings. |
| R2 | App. E, Section 4 | "Use as many rows as you have assigned profiles (10 to 18)". The smallest assignment is 11 profiles (eight experts, App. F Section 5). | "11 to 18". |
| R3 | App. E, Section 2 and Section 3 item 9 | Rating time is given only for 15 and 18 profiles. | Add: "with 11 to 13 profiles (seven or eight experts), about 55 to 104 minutes". |
| R4 | Ch. 3, 3.5 Phase 3 Step 4 | "The researchers export the anonymized records ... keyed by UUID." Records that the researchers can link back through the UUID are pseudonymized, as App. D states. | "pseudonymized records". |
| R5 | Ch. 3, 3.6.6 and 3.6.9; App. F Section 4 | No rule for ties in the system's own scores: which pathway is shown as the recommendation, at what precision S<sub>p</sub> values are compared, how top-1 credit works when the system's top score is tied, and which gap counts among the "three largest" when weighted gaps are equal. | Add one sentence for each. |
| R6 | Ch. 3, 3.4; App. D consent | The pilot testers are 3rd-year students, but the consent asks every user to confirm being a 4th-year student or a fresh graduate. The paper does not say how pilot records are kept out of the main data. | Give pilot testers a pilot version of the consent and mark their records as pilot data. |

Layout check before printing: the first column of Tables 3.1, 3.2 and 3.4 is too narrow ("Leve l", "Cod e", "Ratin g"). Some reference URLs show spaces in the text layer and should be checked: Cheng (2022) "HCT-07 .pdf" and SciPy Community (2026b) "wilco xon.html".

### Checked and correct

- **Power.** N = 50, one-tailed, α = .05, power .80 gives d = 0.357 (paper: 0.36). d = 0.50 needs N ≈ 27 and d = 0.20 needs N ≈ 156. Thirty profiles, two-tailed, give d = 0.529 (paper: 0.53).
- **Precision.** A percentage from 15 respondents: ±25.3 points. A mean from 15 respondents: ±0.554 SD (±8.3 SUS points if SD = 15). Finite population correction: n = 128.7, so 129 of 193. A percentage from 50 of 193: ±12.0 points. Standard error of a share: 0.091 with 30 postings and 0.112 with 20.
- **Binomial (chance top-1 agreement = 25%).** P(X ≥ 13 of 30) = 0.0216. P(X ≥ 15 of 30) = 0.0027. Wilson 95% interval for 18 of 30: 42.3% to 75.4%.
- **Spearman with four pathways.** ρ = 1 − Σd²/10. The exact p-values for ρ = 1 are 1/24 (one-tailed) and 2/24 (two-tailed).
- **Block plans for 5 to 8 experts.** Every profile receives exactly 3 ratings. The profiles per expert match App. F: 18 (five experts); 15 (six); 13 for six experts and 12 for E5 (seven); 11 for six experts and 12 for E2 and E6 (eight). No expert receives two of the larger blocks (seven experts) or two of the smaller blocks (eight experts).
- **App. F, profile P03.** Expert means 4.33, 2.33, 3.33 and 2.67, expert ranks 1, 4, 2, 3, the AHP example (Σd² = 2, ρ = 0.80) and the tie example (3.5) are correct.
- **App. D against Chapter 3.** The three consent boxes, Parts I to V, the 20 Part II items, the 22 competencies (SD1 to SD6, TS1 to TS6, SA1 to SA5, DA1 to DA5), the 17 courses and their mapping (Table 3.3), the grade conversion (Table 3.7), the scoring rule (3.6.6), the 7 competencies without a mapped course, and the SUS formula and example (75) all match.
- **App. E against Chapter 3.** Screening (BSIT degree, at least 3 years, one of the four pathways, conflict of interest), blind rating, the 1-to-5 anchors (Table 3.4) and 5 to 8 minutes per profile all match.
- **App. F against Chapter 3.** Selection from consenting complete submissions, at least 10 per group, seeded random selection, random codes P01 to P30, mixed blocks, mean-then-rank with average ranks for ties, ρ recorded as 0 when undefined, and 1/t top-1 credit all match.
- **Table 3.6 conversion.** Simulated posting sets (8,000 per case; 30 or 38 postings; 5 or 6 competencies; random mention rates) kept CR at or below 0.10 in 98.6% to 100% of sets. Every failing set had a competency with F(i) of 0 or 1, which can happen when a competency that no posting lists is kept as a framework core task (3.5 Phase 1 Step 1). The paper's rule for a failing matrix (keep it and report its CR) already covers this case.

## 3. Research inputs the system needs before deployment

| Input | Paper | Status |
|---|---|---|
| Coded job postings, at least 30 per pathway (target 38) | 3.5 Phase 1 Step 1; 3.6.1 | Not checked. The workbook was unreadable. |
| Inter-coder check: κ ≥ 0.61 on 20 postings | 3.5 Phase 1 Step 1 | Not checked. Needs the workbook. |
| Final list of 22 competencies after the posting check | 3.5 Phase 1 Step 1 | Not received. App. D holds the initial list. |
| Framework levels L<sub>fw</sub> for the 22 competencies, assigned by two researchers before posting collection | 3.6.5 | Not received. |
| AHP weights with CR and bootstrap stability; direct-rating and equal weights | 3.6.2 to 3.6.4; 3.6.7 | Cannot be computed until the postings are available. |
| Required levels R<sub>i,p</sub> | 3.6.5 | Cannot be computed until the postings and L<sub>fw</sub> are available. |
| Learning resources: 2 to 3 per competency, free, open to Philippine 4th-year students and fresh graduates, date checked | 3.5 Phase 1 Step 4 | Not received. The website's 106 resources are tagged by job role, not by competency. |
| Adviser review, pilot test with about 10 non-respondents, statistician certification of Questionnaire A | 3.4; 3.5 Phase 1 Step 5 | Not documented in the files received. |
| Population counts (98 + 95) | 3.2 | Still "assumed, to be confirmed". |

This repository is public. Do not commit the posting workbook while it contains employer names, because Section 3.4 says employer names are not reported.

## 4. System on `main` compared with the research

| Area | Research | `main` | Aligned |
|---|---|---|---|
| Pathways | Software Development, Technical Support, Systems Analysis, Data | Data Analytics, Software Development, Networking, Cybersecurity | No |
| Instrument | 22 self-ratings (1 to 5) and 17 course grades | 200 multiple-choice knowledge items with answer keys | No |
| Consent, Part I, Part II, Part V (SUS and item 11) | Required; Part V only after the results are viewed | None | No |
| Weights | Built from posting frequencies by a fixed rule, computed once by the researchers and stored | Hand-entered Saaty judgments, computed when the page loads; principal eigenvector; CR < 0.10 | No |
| Scores | C<sub>i,p</sub> = (A<sub>i</sub> + G<sub>i</sub>)/2, S<sub>p</sub>, RF<sub>p</sub>, deficits, three largest weighted gaps | Difficulty-weighted % correct; fit scores for 12 careers | No |
| Results | Readiness ranking of the four pathways, S<sub>p</sub>, RF<sub>p</sub>, gaps and 2 to 3 free resources per top gap | Career title with confidence, % correct, answer review, sample experts | No |
| Experts | Blind raters who work outside the system | Consultation requests to sample experts, with the user's result summary | No |
| Storage | Supabase PostgreSQL; answers encrypted; account details stored apart from answers; random UUID | One plain-text JSON file on disk | No |
| Accounts | Private to the owner | No password; result reports open to anyone with the link | No |
| Researcher export keyed by UUID | Required (3.5 Phase 3 Step 4) | None | No |
| Scoring engine checked against a spreadsheet with at least 10 test profiles | Required (3.5 Phase 1 Step 6) | No tests | No |
| Free resources website (`/explore`, `/category/*`) | Part of the study objective (free resources) | 106 resources in 7 categories | Kept as is |

The full list of lapses with proposed fixes (Phase 2) is kept out of this branch until it is approved.

## 5. Account and privacy test (local)

The app was run with `next start` on an empty data folder. This branch has the same code as `main`.

| Step | Result |
|---|---|
| Open `/sign-up` and `/sign-in` | HTTP 200. |
| Open `/dashboard` while signed out | Redirected to `/sign-in`. |
| Create an account (name and e-mail) | Works. The account is created and a session cookie is set. |
| Read own session; open `/dashboard` | Works. |
| Sign out | Works. The session is cleared. |
| Submit a test | Works. The attempt is saved. |
| Open `/reports/<attempt id>` with no cookie | HTTP 200. The page shows the user's name and results. |
| Sign in with only another user's e-mail | Signed in as that user, with their full test history. |
| Send a cookie that holds another user's ID, without signing in | Accepted as that user. |
| Session cookie | `HttpOnly; SameSite=lax`, 30 days, no `Secure` flag. |
| Stored data | `.data/growtern.json`, plain text, file mode 644. |

## 6. Build checks

| Check | Result |
|---|---|
| `npm ci` | OK (Node.js 22.23.4) |
| `npm run typecheck` | OK |
| `npm run build` | OK (Next.js 16.2.10) |
| `npm run lint` | Fails: ESLint 9 finds no `eslint.config.mjs`. |
| Tests | None in the repository. |

## 7. Other branch

`origin/thesis-system` is 3 commits ahead of `main` and not merged (28 November 2026). It holds an earlier attempt that moved the system to Microsoft SQL Server. The paper names Supabase PostgreSQL, and `main` was named as the main system, so this branch starts from `main` and does not use that work.
