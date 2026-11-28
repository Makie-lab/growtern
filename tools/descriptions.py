"""Source of the MS_Description texts that 08_comments.sql stores for every column,
procedure, function, trigger and view (the Data Dictionary Report reads them back).
Run:  python3 tools/descriptions.py   (rewrites the generated part of 08_comments.sql)"""
import pathlib, re

MODULES = {  # table -> (module, order)
 'Reference data (fixed before data collection)': (1, 'pathways proficiency_scale competencies competency_level_descriptions courses course_competency_map grade_conversion saaty_scale random_index survey_items sus_items'),
 'Phase 1: job postings and the weight model': (2, 'job_portals coders job_postings posting_codes posting_extra_skills model_versions model_pathway_stats model_weights model_matrix_cells bootstrap_runs bootstrap_weights bootstrap_pathway_stability bootstrap_profile_stability learning_resources'),
 'Phase 2: respondents (Questionnaire A)': (3, 'accounts respondents respondent_survey_checks self_ratings course_grades assessments assessment_competency_scores assessment_pathway_scores sus_responses'),
 'Phase 3: validation (Questionnaires B and C)': (4, 'experts validation_selections validation_profiles expert_block_assignments expert_ratings'),
 'System': (5, 'audit_log web_sessions consultation_requests'),
}

COLUMNS = '''
accounts.account_id|Surrogate key of the account (identity).
accounts.email|Sign-in e-mail, stored in lower case; unique.
accounts.display_name|Name shown in the menu bar.
accounts.password_hash|bcrypt hash from PHP password_hash(); the plain password is never stored.
accounts.role|respondent or researcher.
accounts.created_at|When the account was created (UTC).
accounts.last_login_at|Last successful sign-in (UTC), set by sp_record_login.
assessment_competency_scores.assessment_id|The submission (FK to assessments).
assessment_competency_scores.competency_id|The competency scored.
assessment_competency_scores.a_score|A_i: the respondent's Part III self-rating (1-5).
assessment_competency_scores.required_level|R_i,p of the locked model used for this submission.
assessment_competency_scores.deficit|max(0, R_i,p - C_i,p).
assessment_competency_scores.weighted_gap|w_i,p x deficit; the three largest per pathway are the top gaps.
assessment_pathway_scores.assessment_id|The submission (FK to assessments).
assessment_pathway_scores.pathway_id|The pathway scored.
assessment_pathway_scores.method|AHP, DR, EW, or a variant: AHP_SELF, AHP_GRADE, AHP_G30, AHP_G70.
assessment_pathway_scores.match_score|S_p = sum of w_i x C_i,p under the method's weights.
assessments.assessment_id|Surrogate key of the submission (identity).
assessments.respondent_uuid|The respondent; unique, so one complete response per person.
assessments.model_id|The locked weight model used to score this submission.
assessments.submitted_at|When Part IV was submitted (UTC); answers are frozen afterward.
assessments.results_viewed_at|When the results page was first opened; Part V is allowed only after it.
assessments.is_straightline|1 when all 22 self-ratings are the same (flagged and kept, Section 3.6.12).
assessments.top_pathway_id|Recommended pathway: highest AHP match score, ties broken by SD, TS, SA, DA order.
audit_log.log_id|Surrogate key (identity).
audit_log.table_name|Table changed by a procedure or trigger.
audit_log.action|INSERT, UPDATE or DELETE.
audit_log.row_key|Key of the changed row (no personal data).
audit_log.logged_at|When the change happened (UTC).
bootstrap_pathway_stability.run_id|The bootstrap run.
bootstrap_pathway_stability.pathway_id|The pathway.
bootstrap_pathway_stability.top_competency_id|Top-weighted competency in the full-sample model.
bootstrap_pathway_stability.top_keep_pct|Percent of resamples in which it stays the top-weighted competency.
bootstrap_profile_stability.run_id|The bootstrap run.
bootstrap_profile_stability.respondent_uuid|A validation profile's respondent.
bootstrap_profile_stability.keep_pct|Percent of resamples in which the profile keeps the same top pathway.
bootstrap_runs.run_id|Surrogate key (identity).
bootstrap_runs.model_id|The model whose weights were resampled.
bootstrap_runs.resamples|Number of resamples B (1,000 in Section 3.6.4).
bootstrap_runs.seed|Recorded random seed; the same seed reproduces the run.
bootstrap_runs.run_at|When the run was made (UTC).
bootstrap_weights.run_id|The bootstrap run.
bootstrap_weights.competency_id|The competency.
bootstrap_weights.ci_low|2.5th percentile of the AHP weight across the resamples.
bootstrap_weights.ci_high|97.5th percentile of the AHP weight across the resamples.
coders.coder_id|Surrogate key (identity).
coders.name|Researcher who codes postings.
coders.coder_role|primary (codes every posting) or second (codes the 20-posting agreement sample).
competencies.competency_id|Key of the competency (1-22).
competencies.code|Short code shown in the questionnaire (SD1 ... DA5); unique.
competencies.pathway_id|Pathway the competency belongs to.
competencies.seq|Order of the competency within its pathway.
competencies.name|Competency name as printed in Questionnaire A Part III.
competencies.framework_source|O*NET / SFIA / NICE reference for L_fw; "DRAFT:" until two researchers confirm it.
competency_level_descriptions.competency_id|The competency.
competency_level_descriptions.level|Proficiency level 1-5 (FK to proficiency_scale).
competency_level_descriptions.description|What a respondent at this level can do, shown next to the rating buttons.
course_competency_map.course_id|The course.
course_competency_map.competency_id|A competency that is a main topic of the course (Table 3.3).
course_grades.respondent_uuid|The respondent.
course_grades.course_id|The course.
course_grades.grade_status|graded, not_yet (not yet taken or in progress) or not_passed (did not pass or not taken).
course_grades.pup_grade|Final PUP grade 1.00-3.00; present only when grade_status = graded (FK to grade_conversion).
courses.course_id|Key of the course (1-17).
courses.course_no|Item number in Part IV.
courses.course_code|PUPQC course code.
courses.title|Course title.
courses.is_elective|1 for the elective courses of Table 3.3.
expert_block_assignments.expert_code|The expert (E01 ...).
expert_block_assignments.block_no|A block of profiles the expert rates (blocks e, e+1, e+2).
expert_ratings.profile_code|The validation profile (P01-P30).
expert_ratings.expert_code|The expert who rated it.
expert_ratings.pathway_id|The pathway rated.
expert_ratings.rating|Readiness rating 1-5 (Table 3.4).
expert_ratings.recorded_at|When the researchers entered the grading row (UTC).
experts.expert_code|Code of the expert (E01 ...); no names are stored.
experts.has_bsit|Screening: holds a BSIT degree.
experts.experience_band|Screening: years of IT experience band (3-5, 6-10, 10+).
experts.pathway_id|Pathway the expert currently works in.
experts.job_title|Current job title (no employer is stored).
experts.has_conflict|Screening: has a conflict of interest (must be 0).
experts.consent_signed|Signed the informed consent of Questionnaire B.
experts.confidentiality_signed|Signed the confidentiality undertaking.
experts.status|active, withdrawn or replaced.
experts.replaces_expert|The expert this one replaces after a dropout (recursive FK).
grade_conversion.pup_grade|PUP grade (1.00, 1.25 ... 3.00).
grade_conversion.converted_score|G score 1-5 (Table 3.7).
grade_conversion.description|PUP meaning of the grade (Excellent ... Passing).
job_portals.portal_id|Surrogate key (identity).
job_portals.name|Portal name (JobStreet, LinkedIn Philippines, Indeed).
job_postings.posting_id|Surrogate key (identity).
job_postings.posting_ref|Reference written on the Extraction Sheet (e.g. SD-001); unique.
job_postings.pathway_id|Pathway the posting was searched for.
job_postings.portal_id|Portal where it was found.
job_postings.title|Job title as posted; CHECK rejects senior, lead, manager and similar titles (rule 3).
job_postings.title_keyword|Search keyword that found it.
job_postings.entry_rule|Why it counts as entry level: fresh_graduate, max_2_years or entry_title (rule 2).
job_postings.city|City of the job.
job_postings.access_date|Date the researchers saved the posting.
job_postings.posting_date|Date the employer posted it, if shown; not after access_date.
job_postings.saved_file|File name of the saved copy (PDF or screenshot).
job_postings.is_bpo|1 for BPO technical-support accounts; allowed only in Technical Support (rule 6).
job_postings.status|included or excluded.
job_postings.exclusion_reason|Required when status = excluded.
job_postings.created_at|When the record was created (UTC).
learning_resources.resource_id|Surrogate key (identity).
learning_resources.competency_id|The one competency the resource is tagged to.
learning_resources.title|Resource title.
learning_resources.provider|Publisher or platform.
learning_resources.url|Link opened from the results page (the system does not record clicks).
learning_resources.resource_type|course, tutorial, documentation or video.
learning_resources.is_free|Must be 1: only free resources are listed.
learning_resources.checked_on|Date a researcher opened and verified the link (Section 3.5 Step 4).
learning_resources.is_active|0 when retired; the list is fixed during data collection.
model_matrix_cells.model_id|The model.
model_matrix_cells.row_competency|Competency i (row).
model_matrix_cells.col_competency|Competency j (column).
model_matrix_cells.ratio|r_ij = (F(i)+1)/(F(j)+1), rounded half up to two decimals.
model_matrix_cells.saaty_value|a_ij from Table 3.6 (reciprocal when r_ij < 1).
model_pathway_stats.model_id|The model.
model_pathway_stats.pathway_id|The pathway matrix.
model_pathway_stats.n_postings|Included postings N_p used.
model_pathway_stats.lambda_max|Principal eigenvalue estimate: mean of (A w)_i / w_i.
model_pathway_stats.consistency_index|CI = (lambda_max - n)/(n - 1).
model_pathway_stats.consistency_ratio|CR = CI / RI.
model_pathway_stats.is_consistent|1 when CR <= 0.10; a failing matrix is kept and reported, never adjusted.
model_versions.model_id|Surrogate key (identity).
model_versions.created_at|When sp_build_model created it (UTC).
model_versions.notes|Researchers' note on the model.
model_versions.uses_sample_data|1 when built from demo sample postings.
model_versions.is_active|1 for the model the scoring engine reads; at most one (filtered unique index).
model_versions.locked_at|Set at the first Part IV submission; a locked model never changes.
model_weights.model_id|The model.
model_weights.competency_id|The competency.
model_weights.n_listing|Postings that list the competency (code 1 or 2).
model_weights.ahp_weight|AHP weight w_i,p (column normalisation and row averages, Section 3.6.3).
model_weights.dr_weight|Direct-rating weight r_i = 1 + 4 s_i, normalised (Section 3.6.7).
model_weights.ew_weight|Equal weight 1/m.
model_weights.l_post|L_post: median level stated in the postings that state one.
model_weights.l_fw|L_fw copied from competencies when the model was built.
pathways.pathway_id|Key of the pathway (1-4).
pathways.code|SD, TS, SA or DA.
pathways.name|Pathway name.
pathways.description|What the pathway covers (Chapter 1, Scope).
pathways.display_order|Order used for display and for breaking ties in the recommendation.
pathways.min_postings|Minimum included postings (30, Section 3.2).
pathways.target_postings|Target included postings (38).
posting_codes.posting_id|The posting.
posting_codes.competency_id|A competency of the posting's own pathway (trigger tg_posting_codes_pathway).
posting_codes.coder_id|The coder.
posting_codes.stated_phrase|Phrase in the posting that gave the level (e.g. "working knowledge").
posting_extra_skills.posting_id|The posting.
posting_extra_skills.skill_name|A listed skill that matches none of the pathway's competencies.
proficiency_scale.level|Level 1-5.
proficiency_scale.meaning|What the level means (Table 3.1).
proficiency_scale.sfia_level|Matching SFIA level.
proficiency_scale.posting_phrases|Posting phrases coded at this level.
random_index.n|Matrix size n.
random_index.ri|Saaty Random Index (1.12 for n = 5, 1.24 for n = 6).
respondent_survey_checks.respondent_uuid|The respondent.
respondent_survey_checks.item_code|A Part II statement the respondent checked (C1-C10, S1-S10).
respondents.account_id|The account; unique, so one respondent per account.
respondents.consent_eligible|Consent box 1: confirms being a BSIT Graduating Student or Fresh Graduate of PUPQC.
respondents.consent_participate|Consent box 2: agrees to take part. Both boxes are required (CHECK).
respondents.consented_at|When consent was given (UTC).
respondents.respondent_status|Part I item 1: graduating or fresh_graduate.
respondents.grad_month|Part I item 2: month of (expected) graduation.
respondents.grad_year|Part I item 2: year of (expected) graduation.
respondents.current_job_pathway|Part I item 3 (fresh graduates only): pathway of the current job, other_it, non_it or not_working.
respondents.part2_completed_at|When Part II was saved (it may have no checked statement).
respondents.other_challenge|Part II "Others" answer for challenges.
respondents.other_strategy|Part II "Others" answer for strategies.
respondents.grades_confirmed|Part IV box: grades were copied from the official grade record.
saaty_scale.saaty_value|Saaty value 1-9.
saaty_scale.ratio_min|Lowest frequency ratio of the bin (Table 3.6).
saaty_scale.ratio_max|Highest ratio of the bin; NULL for the open top bin.
saaty_scale.meaning|Saaty verbal meaning.
self_ratings.respondent_uuid|The respondent.
self_ratings.competency_id|The competency.
self_ratings.rating|Self-rating A_i 1-5 (FK to proficiency_scale).
survey_items.item_code|C1-C10 (challenges) or S1-S10 (strategies).
survey_items.item_type|challenge or strategy.
survey_items.seq|Order within the type.
survey_items.statement|Statement printed in Part II.
survey_items.short_form|Short label used in the result tables.
survey_items.source|Literature source of the item (Table 3.2).
sus_items.item_no|1-10 SUS items, 11 the additional item.
sus_items.statement|Statement printed in Part V.
sus_items.is_sus|1 for the ten SUS items; 0 for item 11 (not part of the SUS score).
sus_responses.respondent_uuid|The respondent.
sus_responses.item_no|The Part V item.
sus_responses.response|Answer 1 (strongly disagree) to 5 (strongly agree).
sus_responses.answered_at|When it was saved (UTC).
validation_profiles.profile_code|P01-P30, assigned in random order.
validation_profiles.selection_id|The selection that drew the profile.
validation_profiles.respondent_uuid|Key-file link to the respondent; researchers only, never on a card.
validation_profiles.block_no|Block of the block plan the profile belongs to.
validation_selections.selection_id|Surrogate key (identity).
validation_selections.seed|Recorded random seed of the selection.
validation_selections.panel_size|Number of experts (5-8).
validation_selections.code_draws|Draws needed until every block mixed both groups.
validation_selections.selected_at|When the selection was made (UTC).
consultation_requests.request_id|Surrogate key (identity).
consultation_requests.account_id|The account that sent the request (deleted with the account).
consultation_requests.expert_ref|Id of the listed practitioner (src/data/experts.ts), e.g. sd-paolo-reyes.
consultation_requests.pathway_id|Pathway of the practitioner.
consultation_requests.preferred_mode|Online or In-person.
consultation_requests.message|What the user wants to discuss (10-2000 characters).
consultation_requests.status|pending, accepted, declined or completed.
consultation_requests.created_at|When the request was sent (UTC).
web_sessions.session_hash|SHA-256 hash of the session cookie; the cookie value itself is never stored.
web_sessions.session_data|Serialized PHP session (signed-in account id, form token, one-time message).
web_sessions.created_at|When the session started (UTC).
web_sessions.last_seen_at|Last request of the session (UTC).
web_sessions.expires_at|The session ends after this time (SESSION_LIFETIME seconds of inactivity, default 2 hours).
job_postings.is_sample|1 for demo postings created by 90_demo_data.sql.
respondents.is_demo|1 for synthetic demo respondents; never part of the study.
'''

ROUTINES = '''
PROCEDURE|sp_audit|Writes one row to audit_log; called by the other procedures and triggers.
PROCEDURE|sp_add_posting|Saves one job posting from the Extraction Sheet and creates its code-0 rows (Section 3.5 Step 1).
PROCEDURE|sp_code_posting|Records one coder's 2/1/0 codes and stated levels for a posting (JSON input, MERGE).
PROCEDURE|sp_exclude_posting|Marks a posting as excluded with the required reason.
PROCEDURE|sp_set_framework_level|Stores L_fw (2-4) and its source for a competency; refused once the model is locked.
PROCEDURE|sp_compute_ahp|AHP arithmetic, set-based: matrix from F(i) (Table 3.6), weights by column normalisation and row averages, lambda_max, CI, CR.
PROCEDURE|sp_activate_model|Makes one model the one the scoring engine reads.
PROCEDURE|sp_build_model|Turns the coded postings into stored weights, Consistency Ratios and required levels (Sections 3.6.1-3.6.7).
PROCEDURE|sp_lock_model|Locks the active model; called automatically at the first submission.
PROCEDURE|sp_run_bootstrap|Weight stability: 1,000 seeded resamples of the postings, percentile intervals and top-keep rates (Section 3.6.4).
PROCEDURE|sp_verify_resource|Records the date a learning resource was verified, or retires it.
PROCEDURE|sp_register_account|Creates an account (e-mail in lower case, bcrypt hash from PHP).
PROCEDURE|sp_record_login|Stamps the last sign-in time.
PROCEDURE|sp_give_consent|Records the consent boxes and creates the respondent under a random UUID.
PROCEDURE|sp_assert_editable|Guard: the respondent exists and has not submitted Part IV.
PROCEDURE|sp_save_demographics|Saves Part I (status, graduation month and year, job pathway for fresh graduates).
PROCEDURE|sp_save_survey|Saves Part II checks (comma-separated codes) and the two "Others" answers.
PROCEDURE|sp_save_self_ratings|Saves the 22 Part III self-ratings (JSON input).
PROCEDURE|sp_save_grades|Saves the 17 Part IV course results (JSON input) and the confirmation box.
PROCEDURE|sp_submit_assessment|The scoring engine (Section 3.6.6): A, G, C, R, deficits, gaps, S_p for AHP/DR/EW and variants, RF_p, recommendation.
PROCEDURE|sp_mark_results_viewed|Stamps when the results page was opened (unlocks Part V).
PROCEDURE|sp_save_sus|Saves the 11 Part V answers; refused before the results were viewed.
PROCEDURE|sp_withdraw_respondent|Right to withdraw: deletes the respondent and, through cascades, every answer and score.
PROCEDURE|sp_register_expert|Registers an expert who passed the Questionnaire B screening.
PROCEDURE|sp_build_block_plan|Builds the block plan for 5-8 experts; expert e rates blocks e, e+1, e+2.
PROCEDURE|sp_select_validation_profiles|Seeded random selection of the 30 profiles, codes P01-P30, and the block plan (Questionnaire C Section 1).
PROCEDURE|sp_record_expert_rating|Saves one grading row (four ratings) for an assigned profile.
PROCEDURE|sp_replace_expert|Registers a replacement expert who takes over the same blocks.
PROCEDURE|sp_purge_study_data|End-of-study deletion of every respondent record (needs a confirmation text).
PROCEDURE|sp_session_read|Returns the data of a valid, unexpired session (PHP session handler).
PROCEDURE|sp_session_write|Saves a session and extends its lifetime (MERGE on the cookie hash).
PROCEDURE|sp_session_destroy|Deletes a session at sign-out or when the session id changes.
PROCEDURE|sp_session_gc|Deletes expired sessions and returns how many were removed.
PROCEDURE|sp_request_consultation|Saves a consultation request to a listed practitioner (up to five a day per account).
VIEW|vw_my_consultation_requests|A user's consultation requests with the pathway code.
PROCEDURE|sp_seed_sample_postings|Demo only: creates flagged sample postings for the defense.
PROCEDURE|sp_seed_demo_respondents|Demo only: creates flagged synthetic respondents.
PROCEDURE|sp_seed_demo_validation|Demo only: creates sample experts, a selection and ratings.
PROCEDURE|sp_purge_demo_data|Removes every demo record and sample posting before real data collection.
FUNCTION|fn_numbers|Inline table of the numbers 1..n (used for resamples and draws).
FUNCTION|fn_seeded_unit|Reproducible random number in [0, 1) from a seed and a key (SHA-256).
FUNCTION|fn_saaty_value|Table 3.6: frequency ratio to Saaty value 1-9.
FUNCTION|fn_pairwise_entry|a_ij from F(i) and F(j): Saaty(r) when r >= 1, otherwise 1/Saaty(1/r).
FUNCTION|fn_required_level|R_i,p from L_post and L_fw; L_fw alone when fewer than 5 postings state a level; bounded 2-4.
FUNCTION|fn_competency_scores|A_i, G_i and C_i,p of one respondent for an input variant and grade weight.
FUNCTION|fn_sus_score|SUS score 0-100 of one respondent (items 1-10).
FUNCTION|fn_active_model|Id of the active weight model.
FUNCTION|fn_block_sizes|Block sizes of the Questionnaire C table for 5-8 experts.
FUNCTION|fn_normal_cdf|Standard normal cumulative distribution.
FUNCTION|fn_normal_quantile|Inverse standard normal distribution (Shapiro-Wilk coefficients).
FUNCTION|fn_lgamma|Log gamma (helper for the t and F distributions).
FUNCTION|fn_incomplete_beta|Regularised incomplete beta (helper for the t and F distributions).
FUNCTION|fn_t_cdf|Student t cumulative distribution (p-values).
FUNCTION|fn_t_quantile|Student t quantile (95% confidence intervals).
FUNCTION|fn_f_cdf|F cumulative distribution.
FUNCTION|fn_f_quantile|F quantile (95% confidence interval of ICC(1,k)).
FUNCTION|fn_shapiro_wilk_p|p-value of the Shapiro-Wilk W statistic (Royston, AS R94).
TRIGGER|posting_codes.tg_posting_codes_pathway|A posting can be coded only for competencies of its own pathway.
TRIGGER|model_weights.tg_model_weights_locked|Blocks changes to the weights of a locked model.
TRIGGER|model_matrix_cells.tg_model_matrix_locked|Blocks changes to the matrix of a locked model.
TRIGGER|model_pathway_stats.tg_model_stats_locked|Blocks changes to the CR statistics of a locked model.
TRIGGER|self_ratings.tg_self_ratings_frozen|Self-ratings cannot change after Part IV is submitted.
TRIGGER|course_grades.tg_course_grades_frozen|Course grades cannot change after Part IV is submitted.
TRIGGER|expert_ratings.tg_expert_ratings_audit|Writes every change of an expert rating to audit_log.
VIEW|vw_account_session|Signed-in account (no password hash) for the menu and role checks.
VIEW|vw_account_login|Account lookup for sign-in; the hash is compared in PHP.
VIEW|vw_respondent_record|The signed-in respondent's own record (consent, Part I, Part II "Others").
VIEW|vw_proficiency_scale|Table 3.1 scale for the Part III page and profile cards.
VIEW|vw_survey_items|Part II statements.
VIEW|vw_my_survey_checks|Part II statements checked by a respondent.
VIEW|vw_sus_items|Part V statements.
VIEW|vw_my_sus_responses|Part V answers of a respondent.
VIEW|vw_my_assessment|A respondent's submission with the recommended pathway.
VIEW|vw_my_self_ratings|A respondent's Part III self-ratings by competency code.
VIEW|vw_my_grades|A respondent's Part IV course results.
VIEW|vw_coders|Coders and their roles.
VIEW|vw_bootstrap_runs|Bootstrap runs with resamples and seed.
VIEW|vw_validation_profile_codes|Profile codes and blocks, without the link to the respondent.
VIEW|vw_collection_readiness|Checklist of what must be true before data collection starts (Section 3.5 Phase 1).
VIEW|vw_security_status|Encryption at rest (TDE), connection encryption (TLS) and the web app's permissions.
VIEW|vw_sus_normality|Shapiro-Wilk W and p of the SUS scores, pooled and by group (Section 3.6.11).
VIEW|vw_demo_flag|1 while demo or sample records exist (shows the DEMO banner).
VIEW|vw_posting_list|Postings with portal, status and primary codes.
VIEW|vw_level_descriptions|Five level descriptions of each competency.
VIEW|vw_models|Weight models and whether any is locked.
VIEW|vw_active_model|The active weight model.
VIEW|vw_bootstrap_latest|Latest bootstrap run of each model.
VIEW|vw_bootstrap_profile_summary|Mean and lowest top-pathway keep rate of the validation profiles.
VIEW|vw_resource_totals|Competencies meeting the 2-3 resource rule and unverified links.
VIEW|vw_resource_list|Learning resources with their competency code.
VIEW|vw_respondent_list|Respondent progress list with a shortened UUID.
VIEW|vw_assessment_scores|A, G, C, R and AHP weight of each competency of a submission.
VIEW|vw_profile_status|Complete respondents by status (count and percent).
VIEW|vw_profile_graduation|Complete respondents by graduation year and month.
VIEW|vw_profile_job|Fresh graduates by current job pathway.
VIEW|vw_validation_pool_counts|Eligible validation profiles per group.
VIEW|vw_latest_selection|The latest validation selection (seed, panel size, draws).
VIEW|vw_validation_status|Profiles selected, active experts and grading rows returned.
VIEW|vw_expert_list|Experts with pathway code and number.
VIEW|vw_grading_rows|Grading rows entered, one per profile and expert.
VIEW|vw_rank_pairs|Expert rank and system rank of each pathway per profile and method.
VIEW|vw_method_rho|Spearman rho per profile and method (Pearson correlation of ranks).
VIEW|vw_top1|Top-1 agreement credit per profile and method (ties 1/t).
VIEW|vw_wilcoxon_input|Series tested with the Wilcoxon signed-rank test (Ho1, Ho2 post-hoc, SUS).
VIEW|vw_wilcoxon|Wilcoxon signed-rank test (Pratt zeros, tie correction): W+, W-, z, p, r.
VIEW|vw_expert_kendall_w_median|Median Kendall's W across profiles.
'''

def lit(s): return "N'" + s.replace("'", "''") + "'"

out = ["\n-- ===== Generated by tools/descriptions.py: modules, column, routine and view descriptions =====",
"""IF OBJECT_ID('tempdb..#set_property') IS NOT NULL DROP PROCEDURE #set_property;
GO
CREATE PROCEDURE #set_property @name SYSNAME, @value NVARCHAR(1000), @l1type VARCHAR(20), @l1 SYSNAME, @l2type VARCHAR(20) = NULL, @l2 SYSNAME = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM sys.fn_listextendedproperty(@name, 'SCHEMA', 'careerpath', @l1type, @l1, @l2type, @l2))
        EXEC sys.sp_updateextendedproperty @name, @value, 'SCHEMA', 'careerpath', @l1type, @l1, @l2type, @l2;
    ELSE
        EXEC sys.sp_addextendedproperty @name, @value, 'SCHEMA', 'careerpath', @l1type, @l1, @l2type, @l2;
END;
GO"""]
seen = set()
for module, (order, tables) in MODULES.items():
    for t in tables.split():
        out.append(f"EXEC #set_property N'Module', {lit(module)}, 'TABLE', {lit(t)};")
        out.append(f"EXEC #set_property N'ModuleOrder', N'{order}', 'TABLE', {lit(t)};")
for line in COLUMNS.strip().splitlines():
    key, desc = line.split('|', 1)
    t, c = key.split('.')
    seen.add(key)
    out.append(f"EXEC #set_property N'MS_Description', {lit(desc)}, 'TABLE', {lit(t)}, 'COLUMN', {lit(c)};")
for line in ROUTINES.strip().splitlines():
    kind, name, desc = line.split('|', 2)
    if kind == 'TRIGGER':
        tbl, trg = name.split('.')
        out.append(f"EXEC #set_property N'MS_Description', {lit(desc)}, 'TABLE', {lit(tbl)}, 'TRIGGER', {lit(trg)};")
    elif name.startswith(('sp_seed', 'sp_purge_demo')):
        continue   # created later by 90_demo_data.sql, which stores its own descriptions
    else:
        out.append(f"EXEC #set_property N'MS_Description', {lit(desc)}, '{kind}', {lit(name)};")
out.append("GO\nDROP PROCEDURE #set_property;\nGO\n")

p = pathlib.Path(__file__).resolve().parent.parent / 'database/sqlserver/08_comments.sql'
s = p.read_text()
marker = "\n-- ===== Generated by tools/descriptions.py"
if marker in s:
    s = s[:s.index(marker)]
p.write_text(s.rstrip() + "\n" + "\n".join(out))
print('08_comments.sql updated:', len(COLUMNS.strip().splitlines()), 'columns,', len(ROUTINES.strip().splitlines()), 'routines/views')
