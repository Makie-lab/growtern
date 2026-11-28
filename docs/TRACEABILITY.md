# Phase 4 — 1:1 check of the research papers against the system

Each row is a requirement stated in the paper or an appendix, and the exact place in the system that implements it.
"Test" points to an automated check: **SE** = `tests/sqlserver_scoring_engine_check.sql` (20 checks),
**ST** = `tests/statistics_check.sql` (11 checks against SciPy), **PC** = `tests/permission-check.mjs` (9 checks),
**SM** = `tests/smoke_test.sh` (Questionnaire A through the same API the pages use, then every page). All pass on the
Azure SQL Database container and on SQL Server 2022, with the Next.js app run directly and from the Docker image
(November 28, 2026). Pages: `QR` = `src/components/assessment/QuestionnaireRunner.tsx` on `/assessment/take`, which
posts each part to `/api/questionnaire`.
After applying parts A and B of `docs/PAPER_REVISIONS.md`, every row is ✅.

## 1. Requirements → system

| # | Paper requirement | Source | System implementation | Test | Status |
|---|---|---|---|---|---|
| 1 | Four pathways: SD (web + mobile), TS, SA, Data | Ch. 1 Scope | `pathways` (CHECK code IN SD, TS, SA, DA) | SM | ✅ |
| 2 | 22 competencies, 5–6 per pathway, with five level descriptions | App. D Part III | `competencies`, `competency_level_descriptions`, QR Part III | SM | ✅ |
| 3 | Common 1–5 scale tied to SFIA levels and posting phrases | Table 3.1 | `proficiency_scale` | — | ✅ |
| 4 | Consent: two required boxes and one optional expert-review box | App. D | `sp_give_consent`, `chk_respondents_consent`, QR consent step | SM | ✅ |
| 5 | Part I status, graduation month/year, optional job pathway for fresh graduates only | App. D Part I | `respondents` + `chk_respondents_job_grp`, QR Part I | SM | ✅ |
| 6 | Part II C1–C10, S1–S10 with "Others" | App. D, Table 3.2 | `survey_items`, `respondent_survey_checks`, QR Part II | SM | ✅ |
| 7 | Part IV 17 courses, grade or "Not yet taken" / "Did not pass or not taken", confirmation box | App. D Part IV, Table 3.3 | `courses`, `course_competency_map`, `course_grades` + `chk_cg_grade_present`, `sp_save_grades`, QR Part IV | SM | ✅ |
| 8 | No student numbers; account details apart from answers; UUID | App. D, Ch. 3.5 | `accounts` vs `respondents.respondent_uuid` | — | ✅ |
| 9 | Grade conversion 1.00 → 5 … 2.75–3.00 → 1 | Table 3.7 | `grade_conversion` | SE T3 | ✅ |
| 10 | C = (A + G)/2; G = mean of passed mapped courses; A alone otherwise | 3.6.6 | `fn_competency_scores` | SE T3, T4, T6 | ✅ |
| 11 | S<sub>p</sub> = Σ w·C, readiness ranking from highest S<sub>p</sub> | 3.6.6 | `sp_submit_assessment`, `vw_readiness_ranking` | SE T1, T2 | ✅ |
| 12 | RF<sub>p</sub> = 100 × Σ w·min(C/R, 1) | 3.6.6 | `assessment_pathway_scores.requirement_fit` | SE T1, T2 | ✅ |
| 13 | Deficit = max(0, R − C); weighted gap; top-3 gaps per pathway with 2–3 resources | 3.6.6, Ch. 1 Scope | `assessment_competency_scores`, `vw_top_gaps`, `vw_gap_resources`, `/assessment/result/[id]` (`PathwayBreakdown`) | SE T2 | ✅ |
| 14 | Resources free, tagged to one competency, checked with date, fixed during collection | 3.5 Step 4 | `learning_resources` (`chk_lr_free`), `sp_verify_resource`, `vw_resource_coverage` | — | ✅ (researchers must still verify each link) |
| 15 | System does not record which resources are opened | App. D, Ch. 1 Scope | Links open directly; no click table exists; the app has no analytics script | — | ✅ |
| 16 | Postings coded 2/1/0 with stated level; second coder on 20; kappa ≥ 0.61 | 3.5 Step 1 | `posting_codes`, `coders`, `vw_coder_agreement` | — | ✅ |
| 17 | Inclusion rules 1–6 | 3.5 Step 1 | country default, `chk_job_postings_title`, `uq_job_postings_duplicate`, `chk_job_postings_bpo`, `vw_posting_counts.bpo_rule_ok` | — | ✅ |
| 18 | ≥ 30 postings per pathway (target 38); shortfall kept and reported | 3.2(d) | `pathways.min_postings/target_postings`, `vw_posting_counts`, `vw_model_consistency.below_minimum_postings` | — | ✅ |
| 19 | Competency-list check (unlisted competency; outside skill ≥ 25%) | 3.5 Step 1 | `vw_competency_list_check`, `vw_extra_skill_review` | — | ✅ |
| 20 | F(i) = Σ codes | 3.6.1 | `vw_posting_frequency` | — | ✅ |
| 21 | r<sub>ij</sub> = (F(i)+1)/(F(j)+1), round half up, Table 3.6, reciprocal | 3.6.2, Table 3.6 | `saaty_scale`, `fn_saaty_value`, `fn_pairwise_entry`, `model_matrix_cells` | SE T14 | ✅ |
| 22 | Weights by column normalisation and row averages | 3.6.3 | `sp_compute_ahp` | SE T13 | ✅ |
| 23 | λmax, CI, CR = CI/RI, RI 1.12 / 1.24, accept CR ≤ 0.10, never adjust entries | 3.6.4 | `random_index`, `model_pathway_stats`, `chk_mps_consistent` | — | ✅ |
| 24 | Bootstrap 1,000 resamples: 95% intervals, top competency kept, profile top pathway kept | 3.6.4 | `sp_run_bootstrap`, `bootstrap_*` tables | — | ✅ |
| 25 | R from L<sub>post</sub> (median) and L<sub>fw</sub>; < 5 postings → L<sub>fw</sub>; bounded 2–4 | 3.6.5 | `fn_required_level`, `vw_posting_effective_levels`; draft L<sub>fw</sub> flagged by `vw_collection_readiness` | — | ✅ (researchers set final L<sub>fw</sub>) |
| 26 | Direct-rating weights r = 1 + 4s; equal weights 1/m | 3.6.7 | `model_weights.dr_weight/ew_weight` | SE T1 | ✅ |
| 27 | Input baselines (self-only, grades-first) and grade weight 30% / 70% | 3.6.6, 3.6.7 | methods `AHP_SELF`, `AHP_GRADE`, `AHP_G30`, `AHP_G70`; `vw_grade_weight_sensitivity` | — | ✅ |
| 28 | Weights stored before any respondent data; never changed afterward | Ch. 1 IPO, 3.5 Step 3 | auto-lock in `sp_submit_assessment`; `tg_model_*_locked` | — | ✅ |
| 29 | Results shown after Part IV; Part V only after viewing results | App. D | `sp_mark_results_viewed` (called by the result page), `sp_save_sus` guard, `SusForm` | SE T11, SM | ✅ |
| 30 | SUS formula; item 11 separate | App. D Part V, 3.6.11 | `fn_sus_score`, `sus_items.is_sus` | SE T12 | ✅ |
| 31 | Straight-line responses flagged and kept | 3.6.12 | `assessments.is_straightline`, `vw_straightline_flags` | SE T1 | ✅ |
| 32 | One complete response per person; duplicates not counted | Ch. 1 Scope | `uq_assessments_resp`, `uq_respondents_account` | — | ✅ |
| 33 | Answers frozen after submission | 3.5 Phase 2 | `sp_assert_editable`, `tg_*_frozen` | SE T10 | ✅ |
| 34 | Withdrawal before analysis removes responses | App. D, 3.5 | `sp_withdraw_respondent` (cascades) | — | ✅ |
| 35 | Data deleted after the study | App. D | `sp_purge_study_data` | — | ✅ |
| 36 | Sample N ≥ 50, ≥ 15 fresh graduates, no quota | 3.2(a) | `vw_sample_status` | — | ✅ |
| 37 | 30 profiles, ~15 per group, ≥ 10 each, random with recorded seed, never synthetic | App. F §1 | `sp_select_validation_profiles`, `validation_selections.seed` | — | ✅ |
| 38 | Codes P01–P30 in random order; redraw until every block mixes groups | App. F §1.5 | `sp_select_validation_profiles` (`code_draws`) | — | ✅ |
| 39 | Key file separate; experts see only code, status, grades, ratings, legend | App. F §1.6, §2 | `validation_profiles`; `vw_profile_card_*`; `/admin/cards` | SM | ✅ |
| 40 | Expert screening: BSIT, ≥ 3 years, current pathway, no conflict; consent + confidentiality | App. E §1–2 | `experts` (`chk_experts_eligible`), `sp_register_expert` | — | ✅ |
| 41 | Block plan for 5–8 experts; expert e rates e, e+1, e+2; 3 ratings per profile | App. F §5 | `fn_block_sizes`, `sp_build_block_plan`, `vw_block_plan` | — | ✅ |
| 42 | Dropouts: replacement rates same profiles; ratings kept | App. F §5 | `sp_replace_expert`, `experts.replaces_expert` | — | ✅ |
| 43 | Readiness rating 1–5 per pathway (Table 3.4) | App. E §4 | `expert_ratings` (`chk_er_rating`), `sp_record_expert_rating` | — | ✅ |
| 44 | Expert means → ranks, ties averaged, compared at two decimals | App. F §4.1–4.3 | `vw_expert_means`, `vw_expert_ranks` (means compared at two decimals) | SE T5 | ✅ |
| 45 | Spearman per profile; Pearson of ranks with ties; undefined → 0 and counted | 3.6.8, App. F §4.5–4.6 | `vw_method_rho`, `vw_profile_agreement` | SE T9 | ✅ |
| 46 | Ho1: Wilcoxon (Pratt), two-tailed; median, mean, r = Z/√N | 3.6.9 | `vw_wilcoxon`, `vw_accuracy_summary` | — | ✅ |
| 47 | Top-1 agreement with 1/t for ties; Cohen's kappa | 3.6.9 | `vw_profile_agreement.top1_credit`, `vw_top1_kappa` | — | ✅ |
| 48 | Pass marks median ρ ≥ 0.50 and top-1 ≥ 50%; level high / moderate / low | 3.6.9 | `vw_accuracy_summary.accuracy_level` | — | ✅ |
| 49 | Ho2: Friedman (tie-corrected), W = Q/60, post-hoc Wilcoxon α = 0.0167, AHP vs EW reported | 3.6.10 | `vw_friedman`, `vw_posthoc_wilcoxon` | — | ✅ |
| 50 | AHP vs DR same top / same ranking counts | 3.6.10 | `vw_accuracy_summary.n_ahp_dr_same_*` | — | ✅ |
| 51 | Agreement among experts: ICC(1,k) and median Kendall's W | 3.6.8 | `vw_expert_icc` (with 95% CI, `fn_f_quantile`), `vw_expert_kendall_w` | ST | ✅ |
| 52 | Ho3: Shapiro-Wilk decides t-test or Wilcoxon; one-sample t vs 68 (one-tailed), Cohen's d, mean/SD/95% CI | 3.6.11, 3.6.12 | `vw_sus_normality`, `fn_shapiro_wilk_p`, `vw_sus_summary.test_to_report` | ST | ✅ |
| 53 | Problem 4.2 mean, SD, frequency, percentage | 3.6.12 | `vw_item11_summary` | — | ✅ |
| 54 | Problems 1–2: frequency, percentage, rank; "Others" listed | 3.6.12 | `vw_survey_frequency`, `vw_survey_others` | SM | ✅ |
| 55 | Real-world check top-1 / top-2 for working fresh graduates | 3.6.12 | `vw_realworld_check` | — | ✅ |
| 56 | Results by group as counts, percentages, means only; tests pooled | 3.6.12 | `vw_sus_summary` (group rows), `vw_accuracy_by_group`, `vw_survey_frequency` | — | ✅ |
| 57 | Scoring engine matches a spreadsheet to 3 decimals on ≥ 10 test profiles | 3.5 Step 6 | `tests/sqlserver_scoring_engine_check.sql` | SE (20/20) | ✅ |
| 58 | Database stores the data encrypted | 3.1 | Transparent Data Encryption on every install (`scripts/db-install.mjs`), TLS on every connection (`DB_ENCRYPT=yes`); shown on *Database → Security* | PC | ✅ |
| 59 | Front end / scoring engine / database architecture | 3.1, 3.5 Step 6 | Next.js pages (GrowTern UI) + Microsoft SQL stored procedures and views | SM | ✅ after A1–A2 |
| 60 | Sample P03 computations | App. F §6 | SE T6–T9 reproduce the card; EW row differs from the paper | SE | ✅ after A3 |
| 61 | Weights and CRs computed once by the researchers before data collection | 3.1, 3.5 Step 3 | `sp_build_model` (Weights page); `vw_collection_readiness` item 4 | SE T13 | ✅ |
| 62 | Tie rules for the recommendation and top-1 credit | 3.6.6, App. F §4.7 | `sp_submit_assessment` (6 decimals, display order), `vw_top1` (shared / (s × t)) | SE T5 | ✅ after A6 |
| 63 | Database design (ERD, data dictionary, procedures) documented | Rubric | `docs/LMR.pdf`, `docs/DDR.pdf`, `docs/Stored_Procedures.pdf`; *Database* page (`/admin/database`) | SM | ✅ after B1 |
| 64 | Job Posting Extraction Sheet and L<sub>fw</sub> table in the appendices | 3.4, 3.6.5 | `docs/templates/*.csv`, Weights page | — | ✅ after B2 |

## 2. Revisions to apply to the paper

See `docs/PAPER_REVISIONS.md` (and `docs/Paper_Revisions.pdf`): parts A (6 corrections) and B (2 additions) are
needed for the 1:1 match; C is conditional; D is optional wording.

## 3. Remaining items that cannot be closed by code

* **Real job-posting data.** The attached workbook could not be read. Until it is imported, the weights shown are from sample
  postings (the DEMO banner says so).
* **L<sub>fw</sub> values.** Draft value 3 for every competency; two researchers must assign them from O*NET / SFIA / NICE.
* **Resource verification.** All 52 links answered HTTP 200 on 2026-11-26, but each must be opened and confirmed free by a researcher.
* **Apple Silicon run.** The Next.js version was tested on x86-64; start it once on the M2 (the PHP version already ran
  there with SQL Server 2022, the engine `setup-mac.sh` now uses by default).
* **Chapters 4 and 5.** They depend on the collected data; the analysis page and CSV exports produce every table they need.
