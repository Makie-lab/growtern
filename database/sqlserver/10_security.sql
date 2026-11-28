/* =============================================================================
   10_security.sql — least privilege for the web application.

   The web app (Next.js) connects as the database user careerpath_app (created by
   scripts/db-install.mjs with the password in .env), a member of the role below.
   The role may:
     * EXECUTE the stored procedures and scalar functions     (every write)
     * SELECT from the views and table-valued functions       (every read)
     * VIEW DEFINITION, so the Database page can show the DDR and source code
   It is never granted SELECT, INSERT, UPDATE or DELETE on a table. The
   procedures and views still reach the tables through ownership chaining
   (same owner, no dynamic SQL), so the rules inside the procedures cannot be
   bypassed by the web app, by a bug in a page, or by SQL injection.
   ========================================================================== */
SET NOCOUNT ON;
GO

IF DATABASE_PRINCIPAL_ID('careerpath_app_role') IS NULL
    CREATE ROLE careerpath_app_role;
GO

GRANT EXECUTE         ON SCHEMA::careerpath TO careerpath_app_role;
GRANT VIEW DEFINITION ON SCHEMA::careerpath TO careerpath_app_role;
DENY  INSERT, UPDATE, DELETE ON SCHEMA::careerpath TO careerpath_app_role;   -- direct writes are refused
GO

-- SELECT on every view and table-valued function, one object at a time (never on a table).
DECLARE @sql NVARCHAR(MAX) = N'';
SELECT @sql += N'GRANT SELECT ON careerpath.' + QUOTENAME(name) + N' TO careerpath_app_role;'
FROM   sys.objects
WHERE  schema_id = SCHEMA_ID('careerpath') AND type IN ('V', 'IF', 'TF');
EXEC sys.sp_executesql @sql;
GO
