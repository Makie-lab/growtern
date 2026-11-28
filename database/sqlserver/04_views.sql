/* =============================================================================
   04_views.sql — read-only views used by the web pages and the defense (T-SQL)
   Grouped by the thesis section each one supports. Analysis views include demo
   rows on purpose: demo and real data never coexist, because
   sp_purge_demo_data must run before data collection, and the web pages show a
   DEMO DATA banner while any demo row exists.
   ========================================================================== */
SET NOCOUNT ON;
GO

/* ---------------------------------------------------------------------------
   1. Reference views
   ------------------------------------------------------------------------ */

-- Competency catalogue with pathway and mapped courses (Table 3.3 / Part III).
CREATE VIEW careerpath.vw_competency_catalog AS
SELECT c.competency_id, c.code, c.name, c.seq,
       p.pathway_id, p.code AS pathway_code, p.name AS pathway_name, p.display_order,
       c.framework_level, c.framework_source,
       ISNULL((SELECT STRING_AGG(co.course_code + ' ' + co.title, '; ') WITHIN GROUP (ORDER BY co.course_no)
               FROM careerpath.course_competency_map m JOIN careerpath.courses co ON co.course_id = m.course_id
               WHERE m.competency_id = c.competency_id), '(self-rating only)') AS mapped_courses,
       (SELECT COUNT(*) FROM careerpath.course_competency_map m WHERE m.competency_id = c.competency_id) AS n_mapped_courses
FROM   careerpath.competencies c
JOIN   careerpath.pathways p ON p.pathway_id = c.pathway_id;
GO

-- Courses with their mapped competency codes (Table 3.3 as printed).
CREATE VIEW careerpath.vw_course_map AS
SELECT co.course_id, co.course_no, co.course_code, co.title, co.is_elective,
       STRING_AGG(c.code, ', ') WITHIN GROUP (ORDER BY c.competency_id) AS mapped_competencies
FROM   careerpath.courses co
JOIN   careerpath.course_competency_map m ON m.course_id = co.course_id
JOIN   careerpath.competencies c ON c.competency_id = m.competency_id
GROUP  BY co.course_id, co.course_no, co.course_code, co.title, co.is_elective;
GO

-- Level descriptions with the competency code (Part III page).
CREATE VIEW careerpath.vw_level_descriptions AS
SELECT d.competency_id, c.code, d.level, d.description
FROM   careerpath.competency_level_descriptions d
JOIN   careerpath.competencies c ON c.competency_id = d.competency_id;
GO

/* ---------------------------------------------------------------------------
   2. Job posting views (Phase 1, Sections 3.5 and 3.6.1)
   ------------------------------------------------------------------------ */

-- Posting counts per pathway against the minimum (30) and target (38).
CREATE VIEW careerpath.vw_posting_counts AS
WITH x AS (
    SELECT p.pathway_id, p.code, p.name, p.min_postings, p.target_postings,
           SUM(CASE WHEN jp.status = 'included' THEN 1 ELSE 0 END)                         AS n_included,
           SUM(CASE WHEN jp.status = 'excluded' THEN 1 ELSE 0 END)                         AS n_excluded,
           SUM(CASE WHEN jp.status = 'included' AND jp.is_bpo = 1 THEN 1 ELSE 0 END)       AS n_bpo,
           SUM(CASE WHEN jp.status = 'included' AND jp.is_sample = 1 THEN 1 ELSE 0 END)    AS n_sample,
           MIN(jp.access_date) AS window_start, MAX(jp.access_date) AS window_end
    FROM   careerpath.pathways p
    LEFT   JOIN careerpath.job_postings jp ON jp.pathway_id = p.pathway_id
    GROUP  BY p.pathway_id, p.code, p.name, p.min_postings, p.target_postings
)
SELECT pathway_id, code, name, min_postings, target_postings,
       ISNULL(n_included, 0) AS n_included, ISNULL(n_excluded, 0) AS n_excluded,
       ISNULL(n_bpo, 0) AS n_bpo, ISNULL(n_sample, 0) AS n_sample,
       CAST(CASE WHEN ISNULL(n_included, 0) >= min_postings    THEN 1 ELSE 0 END AS BIT) AS meets_minimum,
       CAST(CASE WHEN ISNULL(n_included, 0) >= target_postings THEN 1 ELSE 0 END AS BIT) AS meets_target,
       -- Rule 6: BPO accounts may be at most one third of the pathway's postings.
       CAST(CASE WHEN ISNULL(n_bpo, 0) * 3 <= ISNULL(n_included, 0) THEN 1 ELSE 0 END AS BIT) AS bpo_rule_ok,
       window_start, window_end
FROM   x;
GO

-- Postings by portal (reported with the results).
CREATE VIEW careerpath.vw_posting_portals AS
SELECT pt.name AS portal, p.code AS pathway, COUNT(*) AS n_included
FROM   careerpath.job_postings jp
JOIN   careerpath.job_portals pt ON pt.portal_id = jp.portal_id
JOIN   careerpath.pathways p     ON p.pathway_id = jp.pathway_id
WHERE  jp.status = 'included'
GROUP  BY pt.name, p.code;
GO

-- Posting list for the researcher page, with the primary coder's codes.
CREATE VIEW careerpath.vw_posting_list AS
SELECT jp.posting_id, jp.posting_ref, p.code AS pathway_code, pt.name AS portal, jp.title, jp.entry_rule,
       jp.access_date, jp.status, jp.is_sample, jp.is_bpo,
       (SELECT STRING_AGG(c.code + ':' + CAST(pc.code AS VARCHAR(1)), ' ') WITHIN GROUP (ORDER BY c.seq)
        FROM careerpath.posting_codes pc
        JOIN careerpath.competencies c ON c.competency_id = pc.competency_id
        JOIN careerpath.coders cd ON cd.coder_id = pc.coder_id AND cd.coder_role = 'primary'
        WHERE pc.posting_id = jp.posting_id) AS codes
FROM   careerpath.job_postings jp
JOIN   careerpath.job_portals pt ON pt.portal_id = jp.portal_id
JOIN   careerpath.pathways p     ON p.pathway_id = jp.pathway_id;
GO

-- Primary-coder codes with the effective level of Section 3.6.5 step 1:
-- stated level if any; else 3 for a required and 2 for a preferred listing.
CREATE VIEW careerpath.vw_posting_effective_levels AS
SELECT pc.posting_id, jp.pathway_id, pc.competency_id, pc.code,
       CASE WHEN pc.code = 0 THEN NULL
            WHEN pc.stated_level IS NOT NULL THEN pc.stated_level
            WHEN pc.code = 2 THEN 3
            ELSE 2 END AS effective_level
FROM   careerpath.posting_codes pc
JOIN   careerpath.coders cd       ON cd.coder_id = pc.coder_id AND cd.coder_role = 'primary'
JOIN   careerpath.job_postings jp ON jp.posting_id = pc.posting_id AND jp.status = 'included';
GO

-- F(i), number of postings listing i, share s_i, and L_post (median level, half up).
CREATE VIEW careerpath.vw_posting_frequency AS
WITH lvl AS (
    SELECT DISTINCT competency_id,
           PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY effective_level) OVER (PARTITION BY competency_id) AS med
    FROM careerpath.vw_posting_effective_levels WHERE effective_level IS NOT NULL
),
agg AS (
    SELECT e.competency_id, SUM(e.code) AS f_score, SUM(CASE WHEN e.code > 0 THEN 1 ELSE 0 END) AS n_listing
    FROM careerpath.vw_posting_effective_levels e GROUP BY e.competency_id
)
SELECT c.competency_id, c.code, c.pathway_id, c.seq,
       pc.n_included                AS n_postings,
       ISNULL(a.f_score, 0)         AS f_score,
       ISNULL(a.n_listing, 0)       AS n_listing,
       CAST(CASE WHEN pc.n_included > 0 THEN ROUND(CAST(ISNULL(a.n_listing, 0) AS DECIMAL(18,8)) / pc.n_included, 4) ELSE 0 END AS DECIMAL(6,4)) AS share,
       CAST(ROUND(CAST(l.med AS DECIMAL(9,4)), 0) AS SMALLINT) AS l_post
FROM   careerpath.competencies c
JOIN   careerpath.vw_posting_counts pc ON pc.pathway_id = c.pathway_id
LEFT   JOIN agg a ON a.competency_id = c.competency_id
LEFT   JOIN lvl l ON l.competency_id = c.competency_id;
GO

-- Pairs coded by both coders (the second-coder sample, Section 3.5).
CREATE VIEW careerpath.vw_coder_pairs AS
SELECT a.posting_id, jp.pathway_id, a.competency_id,
       a.code AS code_a, b.code AS code_b, a.stated_level AS level_a, b.stated_level AS level_b
FROM   careerpath.posting_codes a
JOIN   careerpath.coders ca ON ca.coder_id = a.coder_id AND ca.coder_role = 'primary'
JOIN   careerpath.posting_codes b ON b.posting_id = a.posting_id AND b.competency_id = a.competency_id
JOIN   careerpath.coders cb ON cb.coder_id = b.coder_id AND cb.coder_role = 'second'
JOIN   careerpath.job_postings jp ON jp.posting_id = a.posting_id;
GO

-- Cohen's kappa (unweighted and linearly weighted) and percent agreement on the
-- 2/1/0 codes, per pathway and overall. Minimum acceptable kappa = 0.61.
CREATE VIEW careerpath.vw_coder_agreement AS
WITH pairs AS (
    SELECT p.code AS scope, cp.code_a, cp.code_b FROM careerpath.vw_coder_pairs cp JOIN careerpath.pathways p ON p.pathway_id = cp.pathway_id
    UNION ALL
    SELECT 'ALL', code_a, code_b FROM careerpath.vw_coder_pairs
),
n AS (SELECT scope, CAST(COUNT(*) AS FLOAT) AS n FROM pairs GROUP BY scope),
k AS (SELECT v.k FROM (VALUES (0), (1), (2)) v(k)),
marg AS (
    SELECT n.scope, k.k,
           SUM(CASE WHEN p.code_a = k.k THEN 1 ELSE 0 END) / n.n AS pa,
           SUM(CASE WHEN p.code_b = k.k THEN 1 ELSE 0 END) / n.n AS pb
    FROM n CROSS JOIN k JOIN pairs p ON p.scope = n.scope
    GROUP BY n.scope, k.k, n.n
),
pe AS (
    SELECT m1.scope,
           SUM(CASE WHEN m1.k = m2.k THEN m1.pa * m2.pb ELSE 0 END) AS pe,
           SUM(m1.pa * m2.pb * ABS(m1.k - m2.k))                    AS pe_w
    FROM marg m1 JOIN marg m2 ON m2.scope = m1.scope
    GROUP BY m1.scope
),
po AS (
    SELECT p.scope,
           SUM(CASE WHEN p.code_a = p.code_b THEN 1.0 ELSE 0 END) / COUNT(*) AS po,
           SUM(ABS(p.code_a - p.code_b) * 1.0) / COUNT(*)                  AS dis_w
    FROM pairs p GROUP BY p.scope
)
SELECT n.scope, CAST(n.n AS INT) AS n_pairs,
       CAST(ROUND(100 * po.po, 2) AS DECIMAL(6,2))                                AS percent_agreement,
       CAST(ROUND((po.po - pe.pe) / NULLIF(1 - pe.pe, 0), 4) AS DECIMAL(8,4))     AS kappa,
       CAST(ROUND(1 - po.dis_w / NULLIF(pe.pe_w, 0), 4) AS DECIMAL(8,4))          AS weighted_kappa,
       CAST(CASE WHEN (po.po - pe.pe) / NULLIF(1 - pe.pe, 0) >= 0.61 THEN 1 ELSE 0 END AS BIT) AS meets_minimum
FROM   n JOIN po ON po.scope = n.scope JOIN pe ON pe.scope = n.scope;
GO

-- Agreement on the stated levels where both coders listed the competency.
CREATE VIEW careerpath.vw_level_agreement AS
SELECT COUNT(*) AS n_pairs,
       CAST(ROUND(100.0 * SUM(CASE WHEN ISNULL(level_a, 0) = ISNULL(level_b, 0) THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS DECIMAL(6,2)) AS percent_agreement
FROM   careerpath.vw_coder_pairs
WHERE  code_a > 0 AND code_b > 0;
GO

-- Competency-list check: share of postings listing each competency.
CREATE VIEW careerpath.vw_competency_list_check AS
SELECT f.code AS competency_code, p.code AS pathway, f.n_postings, f.n_listing, f.share,
       CASE WHEN f.n_postings = 0 THEN 'no postings yet'
            WHEN f.n_listing = 0 THEN 'review: listed in no posting'
            ELSE 'kept' END AS decision_hint
FROM   careerpath.vw_posting_frequency f
JOIN   careerpath.pathways p ON p.pathway_id = f.pathway_id;
GO

-- Outside skills found in at least a quarter of a pathway's postings.
CREATE VIEW careerpath.vw_extra_skill_review AS
SELECT p.code AS pathway, s.skill_name, COUNT(*) AS n_postings,
       CAST(ROUND(CAST(COUNT(*) AS FLOAT) / NULLIF(pc.n_included, 0), 4) AS DECIMAL(6,4)) AS share
FROM   careerpath.posting_extra_skills s
JOIN   careerpath.job_postings jp ON jp.posting_id = s.posting_id AND jp.status = 'included'
JOIN   careerpath.pathways p ON p.pathway_id = jp.pathway_id
JOIN   careerpath.vw_posting_counts pc ON pc.pathway_id = jp.pathway_id
GROUP  BY p.code, s.skill_name, pc.n_included
HAVING CAST(COUNT(*) AS FLOAT) / NULLIF(pc.n_included, 0) >= 0.25;
GO

/* ---------------------------------------------------------------------------
   3. Model views (Sections 3.6.2 to 3.6.7)
   ------------------------------------------------------------------------ */

CREATE VIEW careerpath.vw_models AS
SELECT model_id, created_at, notes, uses_sample_data, is_active, locked_at,
       CAST(CASE WHEN EXISTS (SELECT 1 FROM careerpath.model_versions WHERE locked_at IS NOT NULL) THEN 1 ELSE 0 END AS BIT) AS any_locked
FROM   careerpath.model_versions;
GO

CREATE VIEW careerpath.vw_active_model AS
SELECT * FROM careerpath.vw_models WHERE is_active = 1;
GO

CREATE VIEW careerpath.vw_model_weights AS
SELECT mw.model_id, mv.is_active, mv.locked_at, mv.uses_sample_data,
       p.pathway_id, p.code AS pathway_code, p.name AS pathway_name,
       c.competency_id, c.code, c.name,
       mw.f_score, mw.n_listing, mw.share,
       mw.ahp_weight, mw.dr_weight, mw.ew_weight,
       mw.l_post, mw.l_fw, mw.required_level,
       RANK() OVER (PARTITION BY mw.model_id, p.pathway_id ORDER BY mw.ahp_weight DESC) AS weight_rank
FROM   careerpath.model_weights mw
JOIN   careerpath.model_versions mv ON mv.model_id = mw.model_id
JOIN   careerpath.competencies c    ON c.competency_id = mw.competency_id
JOIN   careerpath.pathways p        ON p.pathway_id = c.pathway_id;
GO

CREATE VIEW careerpath.vw_active_model_weights AS
SELECT * FROM careerpath.vw_model_weights WHERE is_active = 1;
GO

CREATE VIEW careerpath.vw_model_consistency AS
SELECT s.model_id, p.code AS pathway_code, p.name AS pathway_name, s.n_postings,
       CAST(ROUND(s.lambda_max, 4) AS DECIMAL(10,4)) AS lambda_max,
       CAST(ROUND(s.consistency_index, 4) AS DECIMAL(10,4)) AS ci,
       r.ri,
       CAST(ROUND(s.consistency_ratio, 4) AS DECIMAL(10,4)) AS cr,
       s.is_consistent,
       CAST(CASE WHEN s.n_postings < p.min_postings THEN 1 ELSE 0 END AS BIT) AS below_minimum_postings
FROM   careerpath.model_pathway_stats s
JOIN   careerpath.pathways p ON p.pathway_id = s.pathway_id
JOIN   careerpath.random_index r ON r.n = (SELECT COUNT(*) FROM careerpath.competencies c WHERE c.pathway_id = s.pathway_id);
GO

CREATE VIEW careerpath.vw_model_matrix AS
SELECT m.model_id, p.code AS pathway_code, rc.code AS row_code, cc.code AS col_code,
       rc.seq AS row_seq, cc.seq AS col_seq, m.ratio, m.saaty_value,
       CASE WHEN m.saaty_value >= 1 THEN CAST(CAST(ROUND(m.saaty_value, 0) AS INT) AS VARCHAR(2))
            ELSE '1/' + CAST(CAST(ROUND(1 / m.saaty_value, 0) AS INT) AS VARCHAR(2)) END AS saaty_label
FROM   careerpath.model_matrix_cells m
JOIN   careerpath.competencies rc ON rc.competency_id = m.row_competency
JOIN   careerpath.competencies cc ON cc.competency_id = m.col_competency
JOIN   careerpath.pathways p      ON p.pathway_id = rc.pathway_id;
GO

CREATE VIEW careerpath.vw_bootstrap_summary AS
SELECT br.run_id, br.model_id, br.resamples, br.seed, br.run_at,
       c.code, p.code AS pathway_code,
       CAST(ROUND(mw.ahp_weight, 4) AS DECIMAL(8,4)) AS ahp_weight,
       CAST(ROUND(bw.ci_low, 4) AS DECIMAL(8,4))     AS ci_low,
       CAST(ROUND(bw.ci_high, 4) AS DECIMAL(8,4))    AS ci_high,
       tc.code AS pathway_top_competency, bps.top_keep_pct
FROM   careerpath.bootstrap_runs br
JOIN   careerpath.bootstrap_weights bw ON bw.run_id = br.run_id
JOIN   careerpath.competencies c       ON c.competency_id = bw.competency_id
JOIN   careerpath.pathways p           ON p.pathway_id = c.pathway_id
JOIN   careerpath.model_weights mw     ON mw.model_id = br.model_id AND mw.competency_id = bw.competency_id
JOIN   careerpath.bootstrap_pathway_stability bps ON bps.run_id = br.run_id AND bps.pathway_id = p.pathway_id
JOIN   careerpath.competencies tc      ON tc.competency_id = bps.top_competency_id;
GO

CREATE VIEW careerpath.vw_bootstrap_latest AS
SELECT b.* FROM careerpath.vw_bootstrap_summary b
WHERE  b.run_id = (SELECT MAX(run_id) FROM careerpath.bootstrap_runs r WHERE r.model_id = b.model_id);
GO

CREATE VIEW careerpath.vw_bootstrap_profile_summary AS
SELECT s.run_id, COUNT(*) AS n, CAST(ROUND(AVG(s.keep_pct), 1) AS DECIMAL(6,1)) AS mean, MIN(s.keep_pct) AS min
FROM   careerpath.bootstrap_profile_stability s
GROUP  BY s.run_id;
GO

/* ---------------------------------------------------------------------------
   4. Learning resources
   ------------------------------------------------------------------------ */

CREATE VIEW careerpath.vw_resource_coverage AS
SELECT c.competency_id, c.code, c.name,
       SUM(CASE WHEN lr.is_active = 1 THEN 1 ELSE 0 END)                               AS n_active,
       SUM(CASE WHEN lr.is_active = 1 AND lr.checked_on IS NULL THEN 1 ELSE 0 END)     AS n_unchecked,
       CAST(CASE WHEN SUM(CASE WHEN lr.is_active = 1 THEN 1 ELSE 0 END) BETWEEN 2 AND 3 THEN 1 ELSE 0 END AS BIT) AS meets_rule
FROM   careerpath.competencies c
LEFT   JOIN careerpath.learning_resources lr ON lr.competency_id = c.competency_id
GROUP  BY c.competency_id, c.code, c.name;
GO

CREATE VIEW careerpath.vw_resource_totals AS
SELECT SUM(CASE WHEN meets_rule = 1 THEN 1 ELSE 0 END) AS ok, COUNT(*) AS total, SUM(n_unchecked) AS unchecked
FROM   careerpath.vw_resource_coverage;
GO

CREATE VIEW careerpath.vw_resource_list AS
SELECT lr.*, c.code FROM careerpath.learning_resources lr JOIN careerpath.competencies c ON c.competency_id = lr.competency_id;
GO

/* ---------------------------------------------------------------------------
   5. Respondent views (Questionnaire A)
   ------------------------------------------------------------------------ */

-- Progress through Parts I to V; "complete" = complete data for Phase 3.
CREATE VIEW careerpath.vw_respondent_progress AS
SELECT r.respondent_uuid, r.account_id, r.respondent_status, r.is_demo, r.consent_expert_review,
       CAST(CASE WHEN r.respondent_status IS NOT NULL AND r.grad_month IS NOT NULL THEN 1 ELSE 0 END AS BIT) AS part1_done,
       CAST(CASE WHEN r.part2_completed_at IS NOT NULL THEN 1 ELSE 0 END AS BIT) AS part2_done,
       CAST(CASE WHEN (SELECT COUNT(*) FROM careerpath.self_ratings s WHERE s.respondent_uuid = r.respondent_uuid) = 22 THEN 1 ELSE 0 END AS BIT) AS part3_done,
       CAST(CASE WHEN (SELECT COUNT(*) FROM careerpath.course_grades g WHERE g.respondent_uuid = r.respondent_uuid) = 17
                  AND r.grades_confirmed = 1 THEN 1 ELSE 0 END AS BIT) AS part4_done,
       CAST(CASE WHEN a.assessment_id IS NOT NULL THEN 1 ELSE 0 END AS BIT) AS submitted,
       CAST(CASE WHEN a.results_viewed_at IS NOT NULL THEN 1 ELSE 0 END AS BIT) AS results_viewed,
       CAST(CASE WHEN (SELECT COUNT(*) FROM careerpath.sus_responses s WHERE s.respondent_uuid = r.respondent_uuid) = 11 THEN 1 ELSE 0 END AS BIT) AS part5_done,
       a.assessment_id, a.is_straightline
FROM   careerpath.respondents r
LEFT   JOIN careerpath.assessments a ON a.respondent_uuid = r.respondent_uuid;
GO

CREATE VIEW careerpath.vw_complete_respondents AS
SELECT * FROM careerpath.vw_respondent_progress
WHERE  part1_done = 1 AND part2_done = 1 AND part3_done = 1 AND part4_done = 1
  AND  submitted = 1 AND results_viewed = 1 AND part5_done = 1;
GO

-- Researcher list: respondents shown by the first 8 characters of the UUID only.
CREATE VIEW careerpath.vw_respondent_list AS
SELECT LEFT(LOWER(CAST(respondent_uuid AS VARCHAR(36))), 8) AS uuid, respondent_status, consent_expert_review,
       part1_done, part2_done, part3_done, part4_done, submitted, results_viewed, part5_done, is_straightline, is_demo
FROM   careerpath.vw_respondent_progress;
GO

-- Sample size against Section 3.2 (N >= 50, at least 15 BSIT Fresh Graduates).
CREATE VIEW careerpath.vw_sample_status AS
SELECT SUM(CASE WHEN is_demo = 0 THEN 1 ELSE 0 END) AS n_complete,
       SUM(CASE WHEN is_demo = 0 AND respondent_status = 'graduating' THEN 1 ELSE 0 END)     AS n_graduating,
       SUM(CASE WHEN is_demo = 0 AND respondent_status = 'fresh_graduate' THEN 1 ELSE 0 END) AS n_fresh_graduates,
       SUM(CASE WHEN is_demo = 1 THEN 1 ELSE 0 END) AS n_demo,
       CAST(CASE WHEN SUM(CASE WHEN is_demo = 0 THEN 1 ELSE 0 END) >= 50 THEN 1 ELSE 0 END AS BIT) AS meets_total,
       CAST(CASE WHEN SUM(CASE WHEN is_demo = 0 AND respondent_status = 'fresh_graduate' THEN 1 ELSE 0 END) >= 15 THEN 1 ELSE 0 END AS BIT) AS meets_fresh_floor,
       SUM(CASE WHEN consent_expert_review = 1 AND is_demo = 0 THEN 1 ELSE 0 END) AS n_expert_review_consent,
       (SELECT COUNT(*) FROM careerpath.respondents) AS n_all_consented
FROM   careerpath.vw_complete_respondents;
GO

-- Ranks of the four pathways for every assessment and method (1 = highest, ties averaged).
CREATE VIEW careerpath.vw_method_ranks AS
SELECT s.assessment_id, s.method, s.pathway_id, s.match_score,
       CAST(RANK() OVER (PARTITION BY s.assessment_id, s.method ORDER BY ROUND(s.match_score, 6) DESC)
            + (COUNT(*) OVER (PARTITION BY s.assessment_id, s.method, ROUND(s.match_score, 6)) - 1) / 2.0 AS DECIMAL(4,2)) AS pathway_rank,
       COUNT(*) OVER (PARTITION BY s.assessment_id, s.method, ROUND(s.match_score, 6)) AS n_tied
FROM   careerpath.assessment_pathway_scores s;
GO

-- Readiness ranking (AHP), match score, requirement fit score.
CREATE VIEW careerpath.vw_readiness_ranking AS
SELECT a.assessment_id, a.respondent_uuid, p.pathway_id, p.code, p.name, p.display_order,
       CAST(ROUND(s.match_score, 3) AS DECIMAL(6,3))     AS match_score,
       CAST(ROUND(s.requirement_fit, 1) AS DECIMAL(5,1)) AS requirement_fit,
       mr.pathway_rank AS readiness_rank
FROM   careerpath.assessments a
JOIN   careerpath.assessment_pathway_scores s ON s.assessment_id = a.assessment_id AND s.method = 'AHP'
JOIN   careerpath.pathways p ON p.pathway_id = s.pathway_id
JOIN   careerpath.vw_method_ranks mr ON mr.assessment_id = a.assessment_id AND mr.method = 'AHP' AND mr.pathway_id = s.pathway_id;
GO

-- The three largest weighted gaps per pathway (Section 3.6.6).
CREATE VIEW careerpath.vw_top_gaps AS
SELECT * FROM (
    SELECT acs.assessment_id, c.pathway_id, c.competency_id, c.code, c.name,
           CAST(ROUND(acs.c_score, 2) AS DECIMAL(5,2)) AS c_score, acs.required_level,
           CAST(ROUND(acs.deficit, 2) AS DECIMAL(5,2)) AS deficit, acs.weighted_gap,
           ROW_NUMBER() OVER (PARTITION BY acs.assessment_id, c.pathway_id ORDER BY acs.weighted_gap DESC, c.seq) AS gap_rank
    FROM   careerpath.assessment_competency_scores acs
    JOIN   careerpath.competencies c ON c.competency_id = acs.competency_id
    WHERE  acs.deficit > 0
) g
WHERE g.gap_rank <= 3;
GO

CREATE VIEW careerpath.vw_gap_resources AS
SELECT g.assessment_id, g.pathway_id, g.competency_id, g.gap_rank, g.code, g.name,
       lr.title, lr.provider, lr.url, lr.resource_type
FROM   careerpath.vw_top_gaps g
JOIN   careerpath.learning_resources lr ON lr.competency_id = g.competency_id AND lr.is_active = 1;
GO

-- How each competency score was computed (results page).
CREATE VIEW careerpath.vw_assessment_scores AS
SELECT acs.assessment_id, c.competency_id, c.pathway_id, c.code, c.name,
       acs.a_score, acs.g_score, acs.c_score, acs.required_level, mw.ahp_weight
FROM   careerpath.assessment_competency_scores acs
JOIN   careerpath.assessments a  ON a.assessment_id = acs.assessment_id
JOIN   careerpath.competencies c ON c.competency_id = acs.competency_id
JOIN   careerpath.model_weights mw ON mw.model_id = a.model_id AND mw.competency_id = acs.competency_id;
GO

-- A respondent's saved answers (used to prefill the forms).
CREATE VIEW careerpath.vw_my_self_ratings AS
SELECT s.respondent_uuid, c.code, s.rating
FROM   careerpath.self_ratings s JOIN careerpath.competencies c ON c.competency_id = s.competency_id;
GO

CREATE VIEW careerpath.vw_my_grades AS
SELECT cg.respondent_uuid, co.course_no, cg.grade_status,
       CASE WHEN cg.pup_grade IS NULL THEN NULL ELSE FORMAT(cg.pup_grade, '0.00') END AS grade_text
FROM   careerpath.course_grades cg JOIN careerpath.courses co ON co.course_id = cg.course_id;
GO

-- Straight-line responses (same rating on all 22 items), flagged and kept.
CREATE VIEW careerpath.vw_straightline_flags AS
SELECT r.respondent_uuid, LEFT(LOWER(CAST(r.respondent_uuid AS VARCHAR(36))), 8) AS uuid,
       r.respondent_status, MIN(s.rating) AS rating_used
FROM   careerpath.respondents r
JOIN   careerpath.self_ratings s ON s.respondent_uuid = r.respondent_uuid
GROUP  BY r.respondent_uuid, r.respondent_status
HAVING COUNT(*) = 22 AND MIN(s.rating) = MAX(s.rating);
GO

/* ---------------------------------------------------------------------------
   6. Problems 1 and 2 and the respondent profile (Section 3.6.12)
   ------------------------------------------------------------------------ */

CREATE VIEW careerpath.vw_survey_frequency AS
WITH base AS (SELECT respondent_uuid, respondent_status FROM careerpath.vw_complete_respondents),
     tot  AS (SELECT COUNT(*) AS n,
                     SUM(CASE WHEN respondent_status = 'graduating' THEN 1 ELSE 0 END) AS n_g,
                     SUM(CASE WHEN respondent_status = 'fresh_graduate' THEN 1 ELSE 0 END) AS n_f FROM base),
     f AS (
        SELECT si.item_type, si.item_code, si.seq, si.short_form,
               COUNT(b.respondent_uuid) AS frequency,
               SUM(CASE WHEN b.respondent_status = 'graduating' THEN 1 ELSE 0 END) AS f_g,
               SUM(CASE WHEN b.respondent_status = 'fresh_graduate' THEN 1 ELSE 0 END) AS f_f
        FROM   careerpath.survey_items si
        LEFT   JOIN careerpath.respondent_survey_checks rc ON rc.item_code = si.item_code
        LEFT   JOIN base b ON b.respondent_uuid = rc.respondent_uuid
        GROUP  BY si.item_type, si.item_code, si.seq, si.short_form)
SELECT f.item_type, f.item_code, f.seq, f.short_form, f.frequency,
       CAST(ROUND(100.0 * f.frequency / NULLIF(t.n, 0), 1) AS DECIMAL(5,1)) AS [percent],
       RANK() OVER (PARTITION BY f.item_type ORDER BY f.frequency DESC) AS item_rank,
       CAST(ROUND(100.0 * f.f_g / NULLIF(t.n_g, 0), 1) AS DECIMAL(5,1)) AS pct_graduating,
       CAST(ROUND(100.0 * f.f_f / NULLIF(t.n_f, 0), 1) AS DECIMAL(5,1)) AS pct_fresh
FROM   f CROSS JOIN tot t;
GO

CREATE VIEW careerpath.vw_survey_others AS
SELECT 'challenge' AS item_type, other_challenge AS answer FROM careerpath.respondents WHERE LTRIM(RTRIM(ISNULL(other_challenge, ''))) <> ''
UNION ALL
SELECT 'strategy', other_strategy FROM careerpath.respondents WHERE LTRIM(RTRIM(ISNULL(other_strategy, ''))) <> '';
GO

-- Respondent profile (Part I) for the respondents with complete data.
CREATE VIEW careerpath.vw_profile_status AS
SELECT r.respondent_status AS status, COUNT(*) AS n,
       CAST(ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS DECIMAL(5,1)) AS pct
FROM   careerpath.respondents r JOIN careerpath.vw_complete_respondents c ON c.respondent_uuid = r.respondent_uuid
GROUP  BY r.respondent_status;
GO

CREATE VIEW careerpath.vw_profile_graduation AS
SELECT r.respondent_status AS status, r.grad_year AS [year], r.grad_month AS [month], COUNT(*) AS n
FROM   careerpath.respondents r JOIN careerpath.vw_complete_respondents c ON c.respondent_uuid = r.respondent_uuid
GROUP  BY r.respondent_status, r.grad_year, r.grad_month;
GO

CREATE VIEW careerpath.vw_profile_job AS
SELECT ISNULL(r.current_job_pathway, '(no answer)') AS job_pathway, COUNT(*) AS n
FROM   careerpath.respondents r JOIN careerpath.vw_complete_respondents c ON c.respondent_uuid = r.respondent_uuid
WHERE  r.respondent_status = 'fresh_graduate'
GROUP  BY ISNULL(r.current_job_pathway, '(no answer)');
GO

-- Real-world check: fresh graduates whose job pathway matches the top 1 / top 2.
CREATE VIEW careerpath.vw_realworld_check AS
SELECT COUNT(*) AS n_working_in_pathway,
       SUM(CASE WHEN rr.readiness_rank = 1 THEN 1 ELSE 0 END)  AS n_top1_match,
       SUM(CASE WHEN rr.readiness_rank <= 2 THEN 1 ELSE 0 END) AS n_top2_match,
       CAST(ROUND(100.0 * SUM(CASE WHEN rr.readiness_rank = 1 THEN 1 ELSE 0 END)  / NULLIF(COUNT(*), 0), 1) AS DECIMAL(5,1)) AS pct_top1,
       CAST(ROUND(100.0 * SUM(CASE WHEN rr.readiness_rank <= 2 THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 1) AS DECIMAL(5,1)) AS pct_top2
FROM   careerpath.respondents r
JOIN   careerpath.vw_readiness_ranking rr ON rr.respondent_uuid = r.respondent_uuid AND rr.code = r.current_job_pathway
WHERE  r.respondent_status = 'fresh_graduate';
GO

/* ---------------------------------------------------------------------------
   7. Validation and accuracy (Questionnaire C, Sections 3.6.8 to 3.6.10)
   ------------------------------------------------------------------------ */

-- Eligible pool: optional expert-review consent and complete Parts I to V.
CREATE VIEW careerpath.vw_validation_pool AS
SELECT respondent_uuid, respondent_status, is_demo
FROM   careerpath.vw_complete_respondents
WHERE  consent_expert_review = 1;
GO

CREATE VIEW careerpath.vw_validation_pool_counts AS
SELECT SUM(CASE WHEN respondent_status = 'graduating' AND is_demo = 0 THEN 1 ELSE 0 END) AS g,
       SUM(CASE WHEN respondent_status = 'fresh_graduate' AND is_demo = 0 THEN 1 ELSE 0 END) AS f,
       SUM(CASE WHEN is_demo = 1 THEN 1 ELSE 0 END) AS demo
FROM   careerpath.vw_validation_pool;
GO

CREATE VIEW careerpath.vw_latest_selection AS
SELECT s.* FROM careerpath.validation_selections s
WHERE  s.selection_id = (SELECT MAX(selection_id) FROM careerpath.validation_selections);
GO

CREATE VIEW careerpath.vw_validation_status AS
SELECT (SELECT COUNT(*) FROM careerpath.validation_profiles) AS profiles,
       (SELECT COUNT(*) FROM careerpath.experts WHERE status = 'active') AS experts,
       (SELECT COUNT(*) FROM careerpath.expert_ratings) / 4 AS grading_rows;
GO

CREATE VIEW careerpath.vw_expert_list AS
SELECT e.*, p.code AS pathway, CAST(SUBSTRING(e.expert_code, 2, 2) AS INT) AS expert_no
FROM   careerpath.experts e JOIN careerpath.pathways p ON p.pathway_id = e.pathway_id;
GO

-- Anonymized profile card: grades part (no names, e-mails, dates, UUIDs, outputs).
CREATE VIEW careerpath.vw_profile_card_grades AS
SELECT vp.profile_code,
       CASE r.respondent_status WHEN 'graduating' THEN 'BSIT Graduating Student' ELSE 'BSIT Fresh Graduate' END AS respondent_status,
       co.course_no, co.course_code, co.title,
       CASE cg.grade_status WHEN 'graded'  THEN FORMAT(cg.pup_grade, '0.00')
                            WHEN 'not_yet' THEN 'Not yet taken or in progress'
                            ELSE 'Did not pass or not taken' END AS grade
FROM   careerpath.validation_profiles vp
JOIN   careerpath.respondents r    ON r.respondent_uuid = vp.respondent_uuid
JOIN   careerpath.course_grades cg ON cg.respondent_uuid = vp.respondent_uuid
JOIN   careerpath.courses co       ON co.course_id = cg.course_id;
GO

CREATE VIEW careerpath.vw_profile_card_ratings AS
SELECT vp.profile_code, p.name AS pathway, c.code, c.name, s.rating
FROM   careerpath.validation_profiles vp
JOIN   careerpath.self_ratings s ON s.respondent_uuid = vp.respondent_uuid
JOIN   careerpath.competencies c ON c.competency_id = s.competency_id
JOIN   careerpath.pathways p     ON p.pathway_id = c.pathway_id;
GO

-- Which expert rates which profile (block plan).
CREATE VIEW careerpath.vw_expert_assignments AS
SELECT e.expert_code, eba.block_no, vp.profile_code,
       CAST(CASE WHEN (SELECT COUNT(*) FROM careerpath.expert_ratings er
                       WHERE er.expert_code = e.expert_code AND er.profile_code = vp.profile_code) = 4 THEN 1 ELSE 0 END AS BIT) AS is_rated
FROM   careerpath.experts e
JOIN   careerpath.expert_block_assignments eba ON eba.expert_code = e.expert_code
JOIN   careerpath.validation_profiles vp       ON vp.block_no = eba.block_no
WHERE  e.status = 'active';
GO

CREATE VIEW careerpath.vw_block_plan AS
SELECT vp.block_no,
       COUNT(*) AS n_profiles,
       SUM(CASE WHEN r.respondent_status = 'graduating' THEN 1 ELSE 0 END)     AS n_graduating,
       SUM(CASE WHEN r.respondent_status = 'fresh_graduate' THEN 1 ELSE 0 END) AS n_fresh,
       STRING_AGG(vp.profile_code, ', ') WITHIN GROUP (ORDER BY vp.profile_code) AS profiles,
       (SELECT STRING_AGG(eba.expert_code, ', ') WITHIN GROUP (ORDER BY eba.expert_code)
        FROM careerpath.expert_block_assignments eba WHERE eba.block_no = vp.block_no) AS experts
FROM   careerpath.validation_profiles vp
JOIN   careerpath.respondents r ON r.respondent_uuid = vp.respondent_uuid
GROUP  BY vp.block_no;
GO

CREATE VIEW careerpath.vw_grading_rows AS
SELECT er.profile_code, er.expert_code,
       STRING_AGG(p.code + '=' + CAST(er.rating AS VARCHAR(1)), ' ') WITHIN GROUP (ORDER BY p.pathway_id) AS ratings
FROM   careerpath.expert_ratings er JOIN careerpath.pathways p ON p.pathway_id = er.pathway_id
GROUP  BY er.profile_code, er.expert_code;
GO

-- Mean expert rating per profile and pathway; expert ranks from the means compared
-- at two decimals (Questionnaire C, Section 4), ties averaged.
CREATE VIEW careerpath.vw_expert_means AS
SELECT er.profile_code, er.pathway_id, COUNT(*) AS n_ratings, AVG(CAST(er.rating AS FLOAT)) AS mean_rating
FROM   careerpath.expert_ratings er
GROUP  BY er.profile_code, er.pathway_id;
GO

CREATE VIEW careerpath.vw_expert_ranks AS
SELECT m.profile_code, m.pathway_id, m.n_ratings, CAST(ROUND(m.mean_rating, 2) AS DECIMAL(4,2)) AS mean_rating,
       CAST(RANK() OVER (PARTITION BY m.profile_code ORDER BY ROUND(m.mean_rating, 2) DESC)
            + (COUNT(*) OVER (PARTITION BY m.profile_code, ROUND(m.mean_rating, 2)) - 1) / 2.0 AS DECIMAL(4,2)) AS expert_rank
FROM   careerpath.vw_expert_means m
WHERE  m.profile_code IN (SELECT profile_code FROM careerpath.vw_expert_means GROUP BY profile_code HAVING COUNT(*) = 4);
GO

-- Expert rank and method rank of each pathway, per profile and method.
CREATE VIEW careerpath.vw_rank_pairs AS
SELECT vp.profile_code, r.respondent_status, mr.method, mr.pathway_id,
       ex.expert_rank AS er, mr.pathway_rank AS sr, ex.mean_rating, mr.match_score
FROM   careerpath.validation_profiles vp
JOIN   careerpath.respondents r ON r.respondent_uuid = vp.respondent_uuid
JOIN   careerpath.assessments a ON a.respondent_uuid = vp.respondent_uuid
JOIN   careerpath.vw_expert_ranks ex ON ex.profile_code = vp.profile_code
JOIN   careerpath.vw_method_ranks mr ON mr.assessment_id = a.assessment_id AND mr.pathway_id = ex.pathway_id
WHERE  mr.method IN ('AHP', 'DR', 'EW', 'AHP_SELF', 'AHP_GRADE');
GO

-- Spearman rho per profile and method = Pearson correlation of the two rank
-- vectors (equals 1 - Σd²/10 without ties). Undefined rho is recorded as 0.
CREATE VIEW careerpath.vw_method_rho AS
WITH s AS (
    SELECT profile_code, respondent_status, method,
           COUNT(*) AS n, SUM(er) AS sx, SUM(sr) AS sy, SUM(er * sr) AS sxy, SUM(er * er) AS sxx, SUM(sr * sr) AS syy,
           COUNT(DISTINCT er) AS n_er, COUNT(DISTINCT ROUND(match_score, 6)) AS n_scores,
           STRING_AGG(CAST(CAST(er AS FLOAT) AS VARCHAR(5)), ' ') WITHIN GROUP (ORDER BY pathway_id) AS expert_ranks,
           STRING_AGG(CAST(CAST(sr AS FLOAT) AS VARCHAR(5)), ' ') WITHIN GROUP (ORDER BY pathway_id) AS method_ranks,
           STRING_AGG(CAST(mean_rating AS VARCHAR(6)), ' ')       WITHIN GROUP (ORDER BY pathway_id) AS expert_means
    FROM careerpath.vw_rank_pairs
    GROUP BY profile_code, respondent_status, method
)
SELECT profile_code, respondent_status, method, expert_ranks, method_ranks, expert_means,
       CAST(CASE WHEN n_er = 1 OR n_scores = 1 THEN 0
                 ELSE ROUND((n * sxy - sx * sy) / SQRT((n * sxx - sx * sx) * (n * syy - sy * sy)), 6) END AS DECIMAL(9,6)) AS rho,
       CAST(CASE WHEN n_er = 1 THEN 1 ELSE 0 END AS BIT)     AS undefined_expert,
       CAST(CASE WHEN n_scores = 1 THEN 1 ELSE 0 END AS BIT) AS undefined_method
FROM s;
GO

-- Top-1 credit: 1/t when the experts' rank 1 is shared by t pathways and the
-- system's top pathway is one of them; if the system top is itself tied over s
-- pathways, the credit is |overlap| / (s·t).
CREATE VIEW careerpath.vw_top1 AS
WITH t AS (
    SELECT profile_code, method, pathway_id, er, sr,
           MIN(er) OVER (PARTITION BY profile_code, method) AS min_er,
           MIN(sr) OVER (PARTITION BY profile_code, method) AS min_sr
    FROM careerpath.vw_rank_pairs WHERE method IN ('AHP', 'DR')
), a AS (
    SELECT profile_code,
           CAST(SUM(CASE WHEN er = min_er AND sr = min_sr THEN 1.0 ELSE 0 END)
                / (SUM(CASE WHEN er = min_er THEN 1 ELSE 0 END) * SUM(CASE WHEN sr = min_sr THEN 1 ELSE 0 END)) AS DECIMAL(6,4)) AS top1_credit,
           MIN(CASE WHEN sr = min_sr THEN pathway_id END) AS ahp_top_pathway,
           MIN(CASE WHEN er = min_er THEN pathway_id END) AS expert_top_pathway,
           CAST(CASE WHEN SUM(CASE WHEN er = min_er THEN 1 ELSE 0 END) = 1 THEN 1 ELSE 0 END AS BIT) AS expert_top_unique
    FROM t WHERE method = 'AHP' GROUP BY profile_code
), d AS (
    SELECT profile_code, MIN(CASE WHEN sr = min_sr THEN pathway_id END) AS dr_top_pathway FROM t WHERE method = 'DR' GROUP BY profile_code
)
SELECT a.*, d.dr_top_pathway FROM a JOIN d ON d.profile_code = a.profile_code;
GO

-- One row per validation profile: rho of the three weightings and the two input baselines.
CREATE VIEW careerpath.vw_profile_agreement AS
SELECT a.profile_code, a.respondent_status, a.expert_means, a.expert_ranks,
       a.method_ranks AS ahp_ranks, d.method_ranks AS dr_ranks, e.method_ranks AS ew_ranks,
       a.rho AS rho_ahp, d.rho AS rho_dr, e.rho AS rho_ew, sf.rho AS rho_self_only, gf.rho AS rho_grades_first,
       a.undefined_expert, a.undefined_method AS undefined_ahp, d.undefined_method AS undefined_dr, e.undefined_method AS undefined_ew,
       t.top1_credit, t.ahp_top_pathway, t.expert_top_pathway, t.expert_top_unique,
       CAST(CASE WHEN a.method_ranks = d.method_ranks THEN 1 ELSE 0 END AS BIT) AS ahp_dr_same_ranking,
       CAST(CASE WHEN t.dr_top_pathway = t.ahp_top_pathway THEN 1 ELSE 0 END AS BIT) AS ahp_dr_same_top
FROM   careerpath.vw_method_rho a
JOIN   careerpath.vw_method_rho d  ON d.profile_code  = a.profile_code AND d.method  = 'DR'
JOIN   careerpath.vw_method_rho e  ON e.profile_code  = a.profile_code AND e.method  = 'EW'
JOIN   careerpath.vw_method_rho sf ON sf.profile_code = a.profile_code AND sf.method = 'AHP_SELF'
JOIN   careerpath.vw_method_rho gf ON gf.profile_code = a.profile_code AND gf.method = 'AHP_GRADE'
JOIN   careerpath.vw_top1 t        ON t.profile_code  = a.profile_code
WHERE  a.method = 'AHP';
GO

/* ---------------------------------------------------------------------------
   8. Problem 4: SUS (Section 3.6.11)
   ------------------------------------------------------------------------ */

CREATE VIEW careerpath.vw_sus_scores AS
SELECT r.respondent_uuid, r.respondent_status, r.is_demo, x.sus_score,
       (SELECT response FROM careerpath.sus_responses s WHERE s.respondent_uuid = r.respondent_uuid AND s.item_no = 11) AS item11
FROM   careerpath.respondents r
CROSS  APPLY (SELECT careerpath.fn_sus_score(r.respondent_uuid) AS sus_score) x
WHERE  x.sus_score IS NOT NULL;
GO

/* ---------------------------------------------------------------------------
   9. One-sample Wilcoxon signed-rank tests (Pratt method for zeros, normal
      approximation with tie correction). Each test is one "series" of values.
   ------------------------------------------------------------------------ */

CREATE VIEW careerpath.vw_wilcoxon_input AS
SELECT 'Ho1'       AS series, CAST(rho_ahp AS FLOAT) AS x FROM careerpath.vw_profile_agreement
UNION ALL SELECT 'AHP vs EW', CAST(rho_ahp - rho_ew AS FLOAT) FROM careerpath.vw_profile_agreement
UNION ALL SELECT 'AHP vs DR', CAST(rho_ahp - rho_dr AS FLOAT) FROM careerpath.vw_profile_agreement
UNION ALL SELECT 'DR vs EW',  CAST(rho_dr - rho_ew AS FLOAT)  FROM careerpath.vw_profile_agreement
UNION ALL SELECT 'SUS ALL (pooled)', CAST(sus_score - 68 AS FLOAT) FROM careerpath.vw_sus_scores
UNION ALL SELECT 'SUS ' + ISNULL(respondent_status, 'unknown'), CAST(sus_score - 68 AS FLOAT) FROM careerpath.vw_sus_scores;
GO

CREATE VIEW careerpath.vw_wilcoxon AS
WITH v AS (SELECT series, ROUND(x, 6) AS x, ABS(ROUND(x, 6)) AS ax FROM careerpath.vw_wilcoxon_input),
     r AS (SELECT series, x, ax,
                  RANK() OVER (PARTITION BY series ORDER BY ax) + (COUNT(*) OVER (PARTITION BY series, ax) - 1) / 2.0 AS rk
           FROM v),
     ties AS (SELECT series, SUM(t * t * t - t) AS tt
              FROM (SELECT series, CAST(COUNT(*) AS FLOAT) AS t FROM v WHERE x <> 0 GROUP BY series, ax) g GROUP BY series),
     s AS (SELECT r.series, CAST(COUNT(*) AS FLOAT) AS n, CAST(SUM(CASE WHEN x = 0 THEN 1 ELSE 0 END) AS FLOAT) AS n0,
                  SUM(CASE WHEN x > 0 THEN rk ELSE 0 END) AS w_plus, SUM(CASE WHEN x < 0 THEN rk ELSE 0 END) AS w_minus
           FROM r GROUP BY r.series),
     z AS (SELECT s.*, ISNULL(t.tt, 0) AS tt,
                  (s.n * (s.n + 1) - s.n0 * (s.n0 + 1)) / 4.0 AS mean_w,
                  (s.n * (s.n + 1) * (2 * s.n + 1) - s.n0 * (s.n0 + 1) * (2 * s.n0 + 1)) / 24.0 - ISNULL(t.tt, 0) / 48.0 AS var_w
           FROM s LEFT JOIN ties t ON t.series = s.series)
SELECT series, CAST(n AS INT) AS n, CAST(n0 AS INT) AS n_zero, w_plus, w_minus,
       CAST(ROUND(CASE WHEN var_w > 0 THEN (w_plus - mean_w) / SQRT(var_w) END, 4) AS DECIMAL(10,4)) AS z,
       CAST(ROUND(CASE WHEN var_w > 0 THEN 2 * (1 - careerpath.fn_normal_cdf(ABS((w_plus - mean_w) / SQRT(var_w)))) END, 6) AS DECIMAL(10,6)) AS p_two_sided,
       CAST(ROUND(CASE WHEN var_w > 0 THEN 1 - careerpath.fn_normal_cdf((w_plus - mean_w) / SQRT(var_w)) END, 6) AS DECIMAL(10,6)) AS p_one_tailed_greater,
       CAST(ROUND(CASE WHEN var_w > 0 THEN (w_plus - mean_w) / SQRT(var_w) / SQRT(n) END, 4) AS DECIMAL(10,4)) AS effect_r
FROM z;
GO

-- Ho3: mean, SD, 95% CI, one-sample t against 68 (one-tailed), Cohen's d and the
-- Wilcoxon backup, pooled and by group (group rows are descriptive).
-- Shapiro-Wilk normality test of the SUS scores (Section 3.6.11: decides between the
-- one-sample t-test and the Wilcoxon signed-rank test). W by Royston's AS R94
-- coefficients; p from careerpath.fn_shapiro_wilk_p. Pooled and by group.
CREATE VIEW careerpath.vw_sus_normality AS
WITH s AS (
    SELECT ISNULL(respondent_status, 'unknown') AS grp, CAST(sus_score AS FLOAT) AS x FROM careerpath.vw_sus_scores
    UNION ALL
    SELECT 'ALL (pooled)', CAST(sus_score AS FLOAT) FROM careerpath.vw_sus_scores
), o AS (
    SELECT grp, x, ROW_NUMBER() OVER (PARTITION BY grp ORDER BY x) AS i,
           COUNT(*) OVER (PARTITION BY grp) AS n, AVG(x) OVER (PARTITION BY grp) AS xbar
    FROM s
), m AS (
    SELECT o.*, careerpath.fn_normal_quantile((o.i - 0.375) / (o.n + 0.25)) AS mi
    FROM o WHERE o.n BETWEEN 3 AND 5000
), g AS (
    SELECT grp, n, SUM(mi * mi) AS msum, 1.0 / SQRT(n) AS u,
           MAX(CASE WHEN i = n THEN mi END) AS mn, MAX(CASE WHEN i = n - 1 THEN mi END) AS mn1,
           SUM((x - xbar) * (x - xbar)) AS ss
    FROM m GROUP BY grp, n
), c AS (
    SELECT g.*,
           mn / SQRT(msum) + 0.221157 * u - 0.147981 * POWER(u, 2) - 2.071190 * POWER(u, 3) + 4.434685 * POWER(u, 4) - 2.706056 * POWER(u, 5) AS an,
           mn1 / SQRT(msum) + 0.042981 * u - 0.293762 * POWER(u, 2) - 1.752461 * POWER(u, 3) + 5.682633 * POWER(u, 4) - 3.582633 * POWER(u, 5) AS an1
    FROM g
), f AS (
    SELECT c.*, CASE WHEN n > 5 THEN (msum - 2 * mn * mn - 2 * mn1 * mn1) / (1 - 2 * an * an - 2 * an1 * an1)
                     ELSE (msum - 2 * mn * mn) / (1 - 2 * an * an) END AS phi
    FROM c
), a AS (
    SELECT m.grp, m.x,
           CASE WHEN m.n = 3 THEN CASE m.i WHEN 1 THEN -SQRT(0.5) WHEN 3 THEN SQRT(0.5) ELSE 0 END
                WHEN m.i = m.n THEN f.an WHEN m.i = 1 THEN -f.an
                WHEN m.n > 5 AND m.i = m.n - 1 THEN f.an1 WHEN m.n > 5 AND m.i = 2 THEN -f.an1
                ELSE m.mi / SQRT(f.phi) END AS ai
    FROM m JOIN f ON f.grp = m.grp
), w AS (
    SELECT a.grp, f.n, CASE WHEN f.ss > 0 THEN SQUARE(SUM(a.ai * a.x)) / f.ss END AS w
    FROM a JOIN f ON f.grp = a.grp GROUP BY a.grp, f.n, f.ss
)
SELECT grp, n, CAST(ROUND(w, 4) AS DECIMAL(6,4)) AS shapiro_w,
       CAST(ROUND(careerpath.fn_shapiro_wilk_p(w, n), 4) AS DECIMAL(6,4)) AS shapiro_p,
       CAST(CASE WHEN careerpath.fn_shapiro_wilk_p(w, n) >= 0.05 THEN 1 ELSE 0 END AS BIT) AS is_normal
FROM   w;
GO
CREATE VIEW careerpath.vw_sus_summary AS
WITH s AS (
    SELECT ISNULL(respondent_status, 'unknown') AS grp, CAST(sus_score AS FLOAT) AS sus FROM careerpath.vw_sus_scores
    UNION ALL
    SELECT 'ALL (pooled)', CAST(sus_score AS FLOAT) FROM careerpath.vw_sus_scores
), agg AS (SELECT grp, COUNT(*) AS n, AVG(sus) AS mean, STDEV(sus) AS sd FROM s GROUP BY grp),
   t AS (SELECT agg.*, (mean - 68) / (sd / SQRT(n)) AS t, careerpath.fn_t_quantile(0.975, n - 1) AS tq FROM agg WHERE n >= 2 AND sd > 0)
SELECT t.grp, t.n,
       CAST(ROUND(t.mean, 2) AS DECIMAL(6,2)) AS mean, CAST(ROUND(t.sd, 2) AS DECIMAL(6,2)) AS sd,
       CAST(ROUND(t.mean - t.tq * t.sd / SQRT(t.n), 2) AS DECIMAL(6,2)) AS ci_low,
       CAST(ROUND(t.mean + t.tq * t.sd / SQRT(t.n), 2) AS DECIMAL(6,2)) AS ci_high,
       CAST(ROUND(t.t, 4) AS DECIMAL(10,4)) AS t_vs_68,
       CAST(ROUND(1 - careerpath.fn_t_cdf(t.t, t.n - 1), 6) AS DECIMAL(10,6)) AS p_one_tailed,
       CAST(ROUND((t.mean - 68) / t.sd, 4) AS DECIMAL(10,4)) AS cohen_d,
       w.z AS wilcoxon_z, w.p_one_tailed_greater AS wilcoxon_p_one_tailed,
       nm.shapiro_w, nm.shapiro_p,
       -- Section 3.6.11: the t-test when the scores are normal, otherwise the Wilcoxon test.
       CAST(CASE WHEN nm.is_normal = 1 THEN 'one-sample t-test' WHEN nm.is_normal = 0 THEN 'Wilcoxon signed-rank' END AS VARCHAR(25)) AS test_to_report
FROM   t LEFT JOIN careerpath.vw_wilcoxon w ON w.series = 'SUS ' + t.grp
         LEFT JOIN careerpath.vw_sus_normality nm ON nm.grp = t.grp;
GO

-- Problem 4.2: "The results told me what to do next."
CREATE VIEW careerpath.vw_item11_summary AS
WITH x AS (SELECT CAST(s.response AS FLOAT) AS response FROM careerpath.sus_responses s WHERE s.item_no = 11)
SELECT CAST(response AS INT) AS response, COUNT(*) AS frequency,
       CAST(ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS DECIMAL(5,1)) AS [percent],
       (SELECT CAST(ROUND(AVG(response), 2) AS DECIMAL(4,2)) FROM x)   AS overall_mean,
       (SELECT CAST(ROUND(STDEV(response), 2) AS DECIMAL(4,2)) FROM x) AS overall_sd
FROM   x GROUP BY response;
GO

/* ---------------------------------------------------------------------------
   10. Accuracy summaries (Problem 3, Ho1, Ho2)
   ------------------------------------------------------------------------ */

CREATE VIEW careerpath.vw_accuracy_summary AS
WITH a AS (SELECT * FROM careerpath.vw_profile_agreement),
     med AS (SELECT DISTINCT
                    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY rho_ahp)          OVER () AS m_ahp,
                    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY rho_self_only)    OVER () AS m_self,
                    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY rho_grades_first) OVER () AS m_grade
             FROM a),
     agg AS (SELECT COUNT(*) AS n, AVG(CAST(rho_ahp AS FLOAT)) AS mean_rho, AVG(CAST(top1_credit AS FLOAT)) AS top1,
                    SUM(CAST(top1_credit AS FLOAT)) AS top1_n,
                    SUM(CASE WHEN undefined_expert = 1 THEN 1 ELSE 0 END) AS u_e, SUM(CASE WHEN undefined_ahp = 1 THEN 1 ELSE 0 END) AS u_a,
                    SUM(CASE WHEN ahp_dr_same_top = 1 THEN 1 ELSE 0 END) AS same_top, SUM(CASE WHEN ahp_dr_same_ranking = 1 THEN 1 ELSE 0 END) AS same_rank
             FROM a)
SELECT agg.n AS n_profiles,
       CAST(ROUND(med.m_ahp, 3) AS DECIMAL(6,3))  AS median_rho_ahp,
       CAST(ROUND(agg.mean_rho, 3) AS DECIMAL(6,3)) AS mean_rho_ahp,
       CAST(ROUND(100 * agg.top1, 1) AS DECIMAL(5,1)) AS top1_agreement_pct,
       CAST(ROUND(agg.top1_n, 2) AS DECIMAL(6,2))     AS top1_agreements,
       w.z AS wilcoxon_z, w.p_two_sided AS wilcoxon_p, w.effect_r,
       ISNULL(agg.u_e, 0) AS n_undefined_expert, ISNULL(agg.u_a, 0) AS n_undefined_ahp,
       CAST(CASE WHEN med.m_ahp >= 0.50 THEN 1 ELSE 0 END AS BIT) AS rank_pass_mark_met,
       CAST(CASE WHEN agg.top1 >= 0.50 THEN 1 ELSE 0 END AS BIT)  AS top1_pass_mark_met,
       CASE WHEN agg.n = 0 THEN NULL
            WHEN med.m_ahp >= 0.50 AND agg.top1 >= 0.50 THEN 'High'
            WHEN med.m_ahp >= 0.50 OR  agg.top1 >= 0.50 THEN 'Moderate'
            ELSE 'Low' END AS accuracy_level,
       ISNULL(agg.same_top, 0) AS n_ahp_dr_same_top, ISNULL(agg.same_rank, 0) AS n_ahp_dr_same_ranking,
       CAST(ROUND(med.m_self, 3) AS DECIMAL(6,3))  AS median_rho_self_only,
       CAST(ROUND(med.m_grade, 3) AS DECIMAL(6,3)) AS median_rho_grades_first
FROM   agg
LEFT   JOIN med ON 1 = 1
LEFT   JOIN careerpath.vw_wilcoxon w ON w.series = 'Ho1';
GO

-- Accuracy by group (descriptive only; no test compares the groups, Section 3.6.12).
CREATE VIEW careerpath.vw_accuracy_by_group AS
SELECT DISTINCT respondent_status,
       COUNT(*) OVER (PARTITION BY respondent_status) AS n_profiles,
       CAST(ROUND(AVG(CAST(rho_ahp AS FLOAT)) OVER (PARTITION BY respondent_status), 3) AS DECIMAL(6,3)) AS mean_rho_ahp,
       CAST(ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY rho_ahp) OVER (PARTITION BY respondent_status), 3) AS DECIMAL(6,3)) AS median_rho_ahp,
       CAST(ROUND(100 * AVG(CAST(top1_credit AS FLOAT)) OVER (PARTITION BY respondent_status), 1) AS DECIMAL(5,1)) AS top1_agreement_pct
FROM   careerpath.vw_profile_agreement;
GO

-- Cohen's kappa for the top-1 pathway (profiles with a unique expert top).
CREATE VIEW careerpath.vw_top1_kappa AS
WITH t AS (SELECT ahp_top_pathway AS s, expert_top_pathway AS e FROM careerpath.vw_profile_agreement WHERE expert_top_unique = 1),
     n AS (SELECT CAST(COUNT(*) AS FLOAT) AS n FROM t),
     po AS (SELECT SUM(CASE WHEN s = e THEN 1.0 ELSE 0 END) / NULLIF((SELECT n FROM n), 0) AS po FROM t),
     pe AS (SELECT SUM(ps * pe) AS pe FROM (
              SELECT k.k, (SELECT COUNT(*) FROM t WHERE s = k.k) / NULLIF((SELECT n FROM n), 0) AS ps,
                          (SELECT COUNT(*) FROM t WHERE e = k.k) / NULLIF((SELECT n FROM n), 0) AS pe
              FROM (VALUES (1), (2), (3), (4)) k(k)) x)
SELECT CAST((SELECT n FROM n) AS INT) AS n_profiles,
       CAST(ROUND(po.po, 4) AS DECIMAL(6,4)) AS observed, CAST(ROUND(pe.pe, 4) AS DECIMAL(6,4)) AS expected,
       CAST(ROUND((po.po - pe.pe) / NULLIF(1 - pe.pe, 0), 4) AS DECIMAL(6,4)) AS kappa
FROM po CROSS JOIN pe;
GO

-- Ho2: Friedman test (tie-corrected) with Kendall's W; p = exp(-Q/2) for df = 2.
CREATE VIEW careerpath.vw_friedman AS
WITH v AS (
    SELECT profile_code, m.method, ROUND(m.rho, 6) AS rho
    FROM careerpath.vw_profile_agreement
    CROSS APPLY (VALUES ('AHP', rho_ahp), ('DR', rho_dr), ('EW', rho_ew)) m(method, rho)
),
r AS (SELECT profile_code, method, rho,
             RANK() OVER (PARTITION BY profile_code ORDER BY rho) + (COUNT(*) OVER (PARTITION BY profile_code, rho) - 1) / 2.0 AS rk
      FROM v),
ties AS (SELECT SUM(t * t * t - t) AS tt FROM (SELECT CAST(COUNT(*) AS FLOAT) AS t FROM v GROUP BY profile_code, rho) g),
agg AS (SELECT CAST(COUNT(DISTINCT profile_code) AS FLOAT) AS n,
               SUM(CASE WHEN method = 'AHP' THEN rk ELSE 0 END) AS r_ahp,
               SUM(CASE WHEN method = 'DR'  THEN rk ELSE 0 END) AS r_dr,
               SUM(CASE WHEN method = 'EW'  THEN rk ELSE 0 END) AS r_ew
        FROM r),
q AS (SELECT agg.*, ((12 / (n * 3 * 4)) * (r_ahp * r_ahp + r_dr * r_dr + r_ew * r_ew) - 3 * n * 4)
                    / NULLIF(1 - (SELECT tt FROM ties) / (n * (27 - 3)), 0) AS q
      FROM agg WHERE n > 0)
SELECT CAST(n AS INT) AS n_profiles,
       CAST(r_ahp AS DECIMAL(8,2)) AS rank_sum_ahp, CAST(r_dr AS DECIMAL(8,2)) AS rank_sum_dr, CAST(r_ew AS DECIMAL(8,2)) AS rank_sum_ew,
       CAST(ROUND(q, 4) AS DECIMAL(10,4)) AS q, CAST(ROUND(q / (n * 2), 4) AS DECIMAL(10,4)) AS kendall_w,
       CAST(ROUND(EXP(-q / 2), 6) AS DECIMAL(10,6)) AS p_value,
       CAST(CASE WHEN EXP(-q / 2) < 0.05 THEN 1 ELSE 0 END AS BIT) AS rejects_ho2
FROM q;
GO

-- Post-hoc Wilcoxon signed-rank tests (Bonferroni alpha = 0.0167).
CREATE VIEW careerpath.vw_posthoc_wilcoxon AS
SELECT series AS contrast, n, n_zero, z, p_two_sided, effect_r,
       CAST(CASE WHEN p_two_sided < 0.05 / 3 THEN 1 ELSE 0 END AS BIT) AS significant_bonferroni
FROM   careerpath.vw_wilcoxon
WHERE  series IN ('AHP vs EW', 'AHP vs DR', 'DR vs EW');
GO

-- Agreement among the experts: ICC(1,k) per pathway (one-way ANOVA).
CREATE VIEW careerpath.vw_expert_icc AS
WITH x AS (SELECT pathway_id, profile_code, CAST(rating AS FLOAT) AS y FROM careerpath.expert_ratings),
     pm AS (SELECT pathway_id, profile_code, AVG(y) AS m, COUNT(*) AS k FROM x GROUP BY pathway_id, profile_code),
     gm AS (SELECT pathway_id, AVG(y) AS g FROM x GROUP BY pathway_id),
     ssw AS (SELECT x.pathway_id, SUM((x.y - pm.m) * (x.y - pm.m)) AS ssw
             FROM x JOIN pm ON pm.pathway_id = x.pathway_id AND pm.profile_code = x.profile_code GROUP BY x.pathway_id),
     ss AS (SELECT pm.pathway_id, CAST(COUNT(*) AS FLOAT) AS n, AVG(CAST(pm.k AS FLOAT)) AS k,
                   SUM(pm.k * (pm.m - gm.g) * (pm.m - gm.g)) AS ssb
            FROM pm JOIN gm ON gm.pathway_id = pm.pathway_id GROUP BY pm.pathway_id)
,
     ms AS (SELECT ss.pathway_id, ss.n, ss.k, ss.ssb / (ss.n - 1) AS msb, w.ssw / (ss.n * (ss.k - 1)) AS msw,
                   ss.n - 1 AS df1, ss.n * (ss.k - 1) AS df2
            FROM ss JOIN ssw w ON w.pathway_id = ss.pathway_id WHERE ss.n > 1 AND ss.k > 1),
     fx AS (SELECT ms.*, ms.msb / NULLIF(ms.msw, 0) AS f0,
                   careerpath.fn_f_quantile(0.975, ms.df1, ms.df2) AS f_hi12,
                   careerpath.fn_f_quantile(0.975, ms.df2, ms.df1) AS f_hi21
            FROM ms)
-- ICC(1,k) = (MSB - MSW) / MSB; 95% CI (Shrout & Fleiss, 1979): 1 - 1/FL and 1 - 1/FU,
-- FL = F0 / F(0.975; n-1, n(k-1)), FU = F0 * F(0.975; n(k-1), n-1).
SELECT p.code AS pathway, CAST(fx.n AS INT) AS n_profiles, CAST(ROUND(fx.k, 2) AS DECIMAL(5,2)) AS raters_per_profile,
       CAST(ROUND((fx.msb - fx.msw) / NULLIF(fx.msb, 0), 4) AS DECIMAL(8,4)) AS icc_1k,
       CAST(ROUND(1 - 1 / NULLIF(fx.f0 / fx.f_hi12, 0), 4) AS DECIMAL(8,4)) AS icc_ci_low,
       CAST(ROUND(1 - 1 / NULLIF(fx.f0 * fx.f_hi21, 0), 4) AS DECIMAL(8,4)) AS icc_ci_high,
       CAST(ROUND(fx.f0, 4) AS DECIMAL(10,4)) AS f_value
FROM   fx JOIN careerpath.pathways p ON p.pathway_id = fx.pathway_id;
GO

-- Kendall's W of the three experts' rankings within each profile; the median is reported.
CREATE VIEW careerpath.vw_expert_kendall_w AS
WITH er AS (
    SELECT profile_code, expert_code, pathway_id, rating,
           RANK() OVER (PARTITION BY profile_code, expert_code ORDER BY rating DESC)
             + (COUNT(*) OVER (PARTITION BY profile_code, expert_code, rating) - 1) / 2.0 AS rk
    FROM careerpath.expert_ratings
),
ties AS (SELECT profile_code, SUM(t * t * t - t) AS tt
         FROM (SELECT profile_code, CAST(COUNT(*) AS FLOAT) AS t FROM careerpath.expert_ratings GROUP BY profile_code, expert_code, rating) g
         GROUP BY profile_code),
sums AS (SELECT profile_code, pathway_id, SUM(rk) AS r, CAST(COUNT(*) AS FLOAT) AS m FROM er GROUP BY profile_code, pathway_id)
SELECT s.profile_code, CAST(MAX(s.m) AS INT) AS n_experts,
       CAST(ROUND(12 * SUM((s.r - s.m * 2.5) * (s.r - s.m * 2.5)) / NULLIF(MAX(s.m) * MAX(s.m) * 60 - MAX(s.m) * MAX(t.tt), 0), 4) AS DECIMAL(8,4)) AS kendall_w
FROM   sums s JOIN ties t ON t.profile_code = s.profile_code
GROUP  BY s.profile_code;
GO

CREATE VIEW careerpath.vw_expert_kendall_w_median AS
SELECT DISTINCT CAST(ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY kendall_w) OVER (), 3) AS DECIMAL(6,3)) AS median_w,
       COUNT(*) OVER () AS n
FROM   careerpath.vw_expert_kendall_w;
GO

-- Requirement fit and grade-weight sensitivity (descriptive, Section 3.6.12).
CREATE VIEW careerpath.vw_requirement_fit_summary AS
SELECT p.code, p.name, COUNT(*) AS n,
       CAST(ROUND(AVG(s.requirement_fit), 1) AS DECIMAL(5,1)) AS mean_rf,
       CAST(ROUND(MIN(s.requirement_fit), 1) AS DECIMAL(5,1)) AS min_rf,
       CAST(ROUND(MAX(s.requirement_fit), 1) AS DECIMAL(5,1)) AS max_rf
FROM   careerpath.assessment_pathway_scores s
JOIN   careerpath.pathways p ON p.pathway_id = s.pathway_id
WHERE  s.method = 'AHP'
GROUP  BY p.pathway_id, p.code, p.name;
GO

CREATE VIEW careerpath.vw_grade_weight_sensitivity AS
WITH m AS (
    SELECT assessment_id, method, pathway_id, pathway_rank,
           MIN(pathway_rank) OVER (PARTITION BY assessment_id, method) AS best
    FROM careerpath.vw_method_ranks WHERE method IN ('AHP', 'AHP_G30', 'AHP_G70')
), tops AS (
    SELECT assessment_id, method, MIN(pathway_id) AS top_pathway FROM m WHERE pathway_rank = best GROUP BY assessment_id, method
)
SELECT COUNT(*) AS n_assessments,
       CAST(ROUND(100.0 * SUM(CASE WHEN g30.top_pathway <> b.top_pathway THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 1) AS DECIMAL(5,1)) AS pct_top_changes_g30,
       CAST(ROUND(100.0 * SUM(CASE WHEN g70.top_pathway <> b.top_pathway THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 1) AS DECIMAL(5,1)) AS pct_top_changes_g70
FROM   tops b
JOIN   tops g30 ON g30.assessment_id = b.assessment_id AND g30.method = 'AHP_G30'
JOIN   tops g70 ON g70.assessment_id = b.assessment_id AND g70.method = 'AHP_G70'
WHERE  b.method = 'AHP';
GO

/* ---------------------------------------------------------------------------
   11. Exports, dashboard and demo flag
   ------------------------------------------------------------------------ */

CREATE VIEW careerpath.vw_export_validation AS
SELECT profile_code, respondent_status, rho_ahp, rho_dr, rho_ew, rho_self_only, rho_grades_first,
       top1_credit, undefined_expert, undefined_ahp, undefined_dr, undefined_ew,
       expert_ranks, ahp_ranks, dr_ranks, ew_ranks
FROM   careerpath.vw_profile_agreement;
GO

CREATE VIEW careerpath.vw_export_sus AS
SELECT respondent_uuid, respondent_status, sus_score, item11 FROM careerpath.vw_sus_scores;
GO

CREATE VIEW careerpath.vw_demo_flag AS
SELECT CAST(CASE WHEN EXISTS (SELECT 1 FROM careerpath.respondents WHERE is_demo = 1)
                   OR EXISTS (SELECT 1 FROM careerpath.job_postings WHERE is_sample = 1) THEN 1 ELSE 0 END AS BIT) AS d;
GO

/* ---------------------------------------------------------------------------
   Views read by the web pages. The web-app login (careerpath_app) may only
   SELECT from views and EXECUTE procedures (10_security.sql), so every page
   query below goes through one of these instead of a table.
   ------------------------------------------------------------------------ */
CREATE VIEW careerpath.vw_account_session AS
SELECT account_id, email, display_name, role, created_at, last_login_at FROM careerpath.accounts;
GO
-- Sign-in only: the bcrypt hash is compared in the web app (bcryptjs, src/lib/account.ts).
CREATE VIEW careerpath.vw_account_login AS
SELECT account_id, email, password_hash, role FROM careerpath.accounts;
GO
CREATE VIEW careerpath.vw_respondent_record AS
SELECT respondent_uuid, account_id, consent_eligible, consent_participate, consent_expert_review, consented_at,
       respondent_status, grad_month, grad_year, current_job_pathway, part2_completed_at,
       other_challenge, other_strategy, grades_confirmed, is_demo
FROM   careerpath.respondents;
GO
CREATE VIEW careerpath.vw_proficiency_scale AS
SELECT level, meaning, sfia_level, posting_phrases FROM careerpath.proficiency_scale;
GO
CREATE VIEW careerpath.vw_survey_items AS
SELECT item_code, item_type, seq, statement FROM careerpath.survey_items;
GO
CREATE VIEW careerpath.vw_my_survey_checks AS
SELECT respondent_uuid, item_code FROM careerpath.respondent_survey_checks;
GO
CREATE VIEW careerpath.vw_sus_items AS
SELECT item_no, statement, is_sus FROM careerpath.sus_items;
GO
CREATE VIEW careerpath.vw_my_sus_responses AS
SELECT respondent_uuid, item_no, response FROM careerpath.sus_responses;
GO
CREATE VIEW careerpath.vw_my_assessment AS
SELECT a.assessment_id, a.respondent_uuid, a.model_id, a.submitted_at, a.results_viewed_at, a.is_straightline,
       a.top_pathway_id, p.code AS top_pathway_code, p.name AS top_pathway_name
FROM   careerpath.assessments a JOIN careerpath.pathways p ON p.pathway_id = a.top_pathway_id;
GO
CREATE VIEW careerpath.vw_coders AS
SELECT coder_id, name, coder_role FROM careerpath.coders;
GO
CREATE VIEW careerpath.vw_bootstrap_runs AS
SELECT run_id, model_id, resamples, seed, run_at FROM careerpath.bootstrap_runs;
GO
-- Profile codes only; the code-to-UUID key stays in validation_profiles (researchers' key file).
CREATE VIEW careerpath.vw_validation_profile_codes AS
SELECT profile_code, block_no FROM careerpath.validation_profiles;
GO

/* ---------------------------------------------------------------------------
   Readiness checklist (Section 3.5, Phase 1): what must be true before
   Phase 2 data collection starts. Shown on the researcher dashboard.
   ------------------------------------------------------------------------ */
CREATE VIEW careerpath.vw_collection_readiness AS
WITH pc AS (SELECT SUM(CASE WHEN meets_minimum = 1 THEN 1 ELSE 0 END) AS ok_paths, COUNT(*) AS n_paths,
                   SUM(n_sample) AS n_sample, SUM(n_included) AS n_included FROM careerpath.vw_posting_counts),
     ka AS (SELECT MAX(kappa) AS kappa, MAX(n_pairs) AS n_pairs FROM careerpath.vw_coder_agreement WHERE scope = 'ALL'),
     lf AS (SELECT SUM(CASE WHEN framework_level IS NULL OR framework_source IS NULL OR framework_source LIKE 'DRAFT%' THEN 1 ELSE 0 END) AS n_draft,
                   COUNT(*) AS n FROM careerpath.competencies),
     am AS (SELECT TOP (1) mv.model_id, mv.uses_sample_data, mv.locked_at FROM careerpath.model_versions mv WHERE mv.is_active = 1),
     cr AS (SELECT COUNT(*) AS n, SUM(CASE WHEN s.is_consistent = 1 THEN 1 ELSE 0 END) AS ok
            FROM careerpath.model_pathway_stats s JOIN am ON am.model_id = s.model_id),
     lr AS (SELECT SUM(n_unchecked) AS n_unchecked, SUM(CASE WHEN meets_rule = 1 THEN 0 ELSE 1 END) AS n_bad FROM careerpath.vw_resource_coverage),
     dm AS (SELECT COUNT(*) AS n_demo FROM careerpath.respondents WHERE is_demo = 1)
SELECT v.seq, v.item, v.paper_section, v.is_met, v.detail
FROM   pc CROSS JOIN ka CROSS JOIN lf CROSS JOIN lr CROSS JOIN dm
LEFT   JOIN am ON 1 = 1 LEFT JOIN cr ON 1 = 1
CROSS  APPLY (VALUES
    (1, 'Real job postings: at least 30 per pathway, no sample postings', '3.2(d), 3.5 Step 1',
        CAST(CASE WHEN pc.ok_paths = pc.n_paths AND pc.n_sample = 0 THEN 1 ELSE 0 END AS BIT),
        CONCAT(pc.n_included, ' included postings, ', pc.ok_paths, ' of ', pc.n_paths, ' pathways at the minimum, ', pc.n_sample, ' sample postings')),
    (2, 'Second-coder agreement: Cohen''s kappa >= 0.61', '3.5 Step 1',
        CAST(CASE WHEN ka.kappa >= 0.61 THEN 1 ELSE 0 END AS BIT),
        CASE WHEN ka.kappa IS NULL THEN 'No second-coder sample yet' ELSE CONCAT('kappa = ', ka.kappa, ' on ', ka.n_pairs, ' code pairs') END),
    (3, 'Framework levels L_fw assigned from O*NET / SFIA / NICE', '3.6.5',
        CAST(CASE WHEN lf.n_draft = 0 THEN 1 ELSE 0 END AS BIT),
        CONCAT(lf.n_draft, ' of ', lf.n, ' competencies still have a draft L_fw')),
    (4, 'Active weight model built from the real postings', '3.5 Step 3',
        CAST(CASE WHEN am.model_id IS NOT NULL AND am.uses_sample_data = 0 THEN 1 ELSE 0 END AS BIT),
        CASE WHEN am.model_id IS NULL THEN 'No active model' WHEN am.uses_sample_data = 1 THEN CONCAT('Model ', am.model_id, ' uses sample postings') ELSE CONCAT('Model ', am.model_id) END),
    (5, 'Consistency Ratio reported for every pathway (CR <= 0.10 or reported as a finding)', '3.6.4',
        CAST(CASE WHEN cr.n > 0 THEN 1 ELSE 0 END AS BIT),
        CASE WHEN cr.n IS NULL OR cr.n = 0 THEN 'Build the model first' ELSE CONCAT(cr.ok, ' of ', cr.n, ' pathway matrices have CR <= 0.10') END),
    (6, 'Learning resources: 2-3 per competency, each verified with a date', '3.5 Step 4',
        CAST(CASE WHEN lr.n_unchecked = 0 AND lr.n_bad = 0 THEN 1 ELSE 0 END AS BIT),
        CONCAT(lr.n_unchecked, ' resources not yet verified; ', lr.n_bad, ' competencies outside 2-3 resources')),
    (7, 'Demo respondents removed (no invented profiles in the study)', 'App. F Section 1',
        CAST(CASE WHEN dm.n_demo = 0 THEN 1 ELSE 0 END AS BIT),
        CONCAT(dm.n_demo, ' demo respondents; run EXEC careerpath.sp_purge_demo_data')),
    (8, 'Weights and required levels locked at the first submission', '3.5 Step 3, Ch. 1 IPO',
        CAST(CASE WHEN am.locked_at IS NOT NULL THEN 1 ELSE 0 END AS BIT),
        CASE WHEN am.locked_at IS NULL THEN 'Not locked yet (locks automatically at the first Part IV submission)' ELSE CONCAT('Locked on ', CONVERT(VARCHAR(19), am.locked_at, 120), ' UTC') END)
) v(seq, item, paper_section, is_met, detail);
GO

-- Security status shown on the Database page: encryption at rest (TDE) and the
-- permissions of the signed-in database user. (Encryption of each connection is in
-- sys.dm_exec_connections.encrypt_option, which only an administrator can read.)
CREATE VIEW careerpath.vw_security_status AS
SELECT DB_NAME() AS database_name,
       CAST(SERVERPROPERTY('Edition') AS NVARCHAR(128)) AS engine_edition,
       CAST(SERVERPROPERTY('ProductVersion') AS NVARCHAR(128)) AS engine_version,
       CAST((SELECT is_encrypted FROM sys.databases WHERE database_id = DB_ID()) AS BIT) AS tde_encrypted_at_rest,
       CAST(CONNECTIONPROPERTY('net_transport') AS NVARCHAR(40)) AS net_transport,
       USER_NAME() AS database_user,
       CAST(IS_ROLEMEMBER('careerpath_app_role') AS BIT) AS in_app_role,
       CAST(HAS_PERMS_BY_NAME('careerpath.accounts', 'OBJECT', 'SELECT') AS BIT) AS can_select_tables,
       CAST(HAS_PERMS_BY_NAME('careerpath.accounts', 'OBJECT', 'INSERT') AS BIT) AS can_insert_tables,
       CAST(HAS_PERMS_BY_NAME('careerpath.vw_readiness_ranking', 'OBJECT', 'SELECT') AS BIT) AS can_select_views,
       CAST(HAS_PERMS_BY_NAME('careerpath.sp_submit_assessment', 'OBJECT', 'EXECUTE') AS BIT) AS can_execute_procedures;
GO

CREATE VIEW careerpath.vw_my_consultation_requests AS
SELECT cr.request_id, cr.account_id, cr.expert_ref, p.code AS pathway_code, cr.preferred_mode, cr.status, cr.created_at
FROM   careerpath.consultation_requests cr JOIN careerpath.pathways p ON p.pathway_id = cr.pathway_id;
GO

