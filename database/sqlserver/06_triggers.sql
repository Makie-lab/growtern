/* =============================================================================
   06_triggers.sql — rules that a CHECK constraint cannot express because they
   look at another table. They protect the data even if someone bypasses the
   stored procedures (for example, by editing a table directly in SSMS).
   SQL Server triggers are statement-level: they read the virtual tables
   "inserted" and "deleted".
   ========================================================================== */
SET NOCOUNT ON;
GO

-- T1. A posting can only be coded for competencies of its own pathway.
CREATE TRIGGER careerpath.tg_posting_codes_pathway ON careerpath.posting_codes
AFTER INSERT, UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM inserted i
               JOIN careerpath.job_postings jp ON jp.posting_id = i.posting_id
               JOIN careerpath.competencies c  ON c.competency_id = i.competency_id
               WHERE c.pathway_id <> jp.pathway_id)
        THROW 50101, 'A competency is not part of the pathway of the posting.', 1;
END;
GO

-- T2. Weights, matrices and required levels of a locked model never change.
--     (Deleting rows because their model is deleted is allowed.)
CREATE TRIGGER careerpath.tg_model_weights_locked ON careerpath.model_weights
AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM (SELECT model_id FROM inserted UNION SELECT model_id FROM deleted) x
               JOIN careerpath.model_versions mv ON mv.model_id = x.model_id WHERE mv.locked_at IS NOT NULL)
        THROW 50102, 'The model is locked; its weights and required levels cannot be changed.', 1;
END;
GO
CREATE TRIGGER careerpath.tg_model_matrix_locked ON careerpath.model_matrix_cells
AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM (SELECT model_id FROM inserted UNION SELECT model_id FROM deleted) x
               JOIN careerpath.model_versions mv ON mv.model_id = x.model_id WHERE mv.locked_at IS NOT NULL)
        THROW 50102, 'The model is locked; its matrix cannot be changed.', 1;
END;
GO
CREATE TRIGGER careerpath.tg_model_stats_locked ON careerpath.model_pathway_stats
AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM (SELECT model_id FROM inserted UNION SELECT model_id FROM deleted) x
               JOIN careerpath.model_versions mv ON mv.model_id = x.model_id WHERE mv.locked_at IS NOT NULL)
        THROW 50102, 'The model is locked; its consistency results cannot be changed.', 1;
END;
GO

-- T3. Self-ratings and grades cannot change after Part IV was submitted
--     (deleting the whole respondent for a withdrawal is still allowed).
CREATE TRIGGER careerpath.tg_self_ratings_frozen ON careerpath.self_ratings
AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM (SELECT respondent_uuid FROM inserted UNION SELECT respondent_uuid FROM deleted) x
               JOIN careerpath.assessments a ON a.respondent_uuid = x.respondent_uuid)
        THROW 50103, 'Answers are frozen after submission.', 1;
END;
GO
CREATE TRIGGER careerpath.tg_course_grades_frozen ON careerpath.course_grades
AFTER INSERT, UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM (SELECT respondent_uuid FROM inserted UNION SELECT respondent_uuid FROM deleted) x
               JOIN careerpath.assessments a ON a.respondent_uuid = x.respondent_uuid)
        THROW 50103, 'Answers are frozen after submission.', 1;
END;
GO

-- T4. Audit of expert ratings (who/what changed is reviewable for the defense).
CREATE TRIGGER careerpath.tg_expert_ratings_audit ON careerpath.expert_ratings
AFTER UPDATE, DELETE AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO careerpath.audit_log (table_name, action, row_key)
    SELECT 'expert_ratings', CASE WHEN EXISTS (SELECT 1 FROM inserted) THEN 'UPDATE' ELSE 'DELETE' END,
           d.profile_code + '/' + d.expert_code + '/' + CAST(d.pathway_id AS VARCHAR(1))
    FROM deleted d;
END;
GO
