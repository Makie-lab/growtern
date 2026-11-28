/* =============================================================================
   09_data_dictionary.sql — the Data Dictionary Report (DDR) as views.

   These views read the SQL Server catalog (sys.*) and the MS_Description /
   Module extended properties written by 08_comments.sql. The researcher page
   admin/database.php and the generator bin/generate-ddr.php both read them,
   so the DDR shown in the system, the DDR document and the database itself
   can never disagree.
   ========================================================================== */
SET NOCOUNT ON;
GO

-- Description (MS_Description) and module of any object or column.
CREATE FUNCTION careerpath.fn_dd_property (@major_id INT, @minor_id INT, @name SYSNAME)
RETURNS NVARCHAR(1000) AS
BEGIN
    RETURN (SELECT CAST(ep.value AS NVARCHAR(1000)) FROM sys.extended_properties ep
            WHERE ep.class = 1 AND ep.major_id = @major_id AND ep.minor_id = @minor_id AND ep.name = @name);
END;
GO

-- 1. Tables: module, description, number of columns and rows.
CREATE VIEW careerpath.vw_dd_tables AS
SELECT t.object_id,
       ISNULL(careerpath.fn_dd_property(t.object_id, 0, N'Module'), N'Other') AS module,
       CAST(ISNULL(careerpath.fn_dd_property(t.object_id, 0, N'ModuleOrder'), N'99') AS INT) AS module_order,
       t.name AS table_name,
       careerpath.fn_dd_property(t.object_id, 0, N'MS_Description') AS description,
       (SELECT COUNT(*) FROM sys.columns c WHERE c.object_id = t.object_id) AS n_columns,
       (SELECT SUM(p.rows) FROM sys.partitions p WHERE p.object_id = t.object_id AND p.index_id IN (0, 1)) AS n_rows
FROM   sys.tables t
WHERE  t.schema_id = SCHEMA_ID('careerpath');
GO

-- 2. Columns: data type with length, nullability, identity, default, keys, description.
CREATE VIEW careerpath.vw_dd_columns AS
SELECT t.table_name, t.module, t.module_order, c.column_id, c.name AS column_name,
       CAST(TYPE_NAME(c.user_type_id)
            + CASE WHEN TYPE_NAME(c.user_type_id) IN ('varchar', 'char', 'varbinary', 'binary')
                        THEN '(' + CASE WHEN c.max_length = -1 THEN 'MAX' ELSE CAST(c.max_length AS VARCHAR(5)) END + ')'
                   WHEN TYPE_NAME(c.user_type_id) IN ('nvarchar', 'nchar')
                        THEN '(' + CASE WHEN c.max_length = -1 THEN 'MAX' ELSE CAST(c.max_length / 2 AS VARCHAR(5)) END + ')'
                   WHEN TYPE_NAME(c.user_type_id) IN ('decimal', 'numeric')
                        THEN '(' + CAST(c.precision AS VARCHAR(3)) + ',' + CAST(c.scale AS VARCHAR(3)) + ')'
                   WHEN TYPE_NAME(c.user_type_id) IN ('datetime2', 'time', 'datetimeoffset')
                        THEN '(' + CAST(c.scale AS VARCHAR(3)) + ')'
                   ELSE '' END AS VARCHAR(40)) AS data_type,
       CAST(CASE WHEN c.is_nullable = 1 THEN 'NULL' ELSE 'NOT NULL' END AS VARCHAR(8)) AS nullability,
       c.is_identity,
       dc.definition AS default_value,
       CAST(ISNULL((SELECT STRING_AGG(k.k, ', ') WITHIN GROUP (ORDER BY k.o) FROM (
            SELECT DISTINCT CASE kc.type WHEN 'PK' THEN 'PK' ELSE 'UQ' END AS k, CASE kc.type WHEN 'PK' THEN 1 ELSE 3 END AS o
            FROM sys.key_constraints kc
            JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
            WHERE kc.parent_object_id = c.object_id AND ic.column_id = c.column_id
            UNION SELECT 'FK', 2 FROM sys.foreign_key_columns f WHERE f.parent_object_id = c.object_id AND f.parent_column_id = c.column_id
            UNION SELECT 'CK', 4 FROM sys.check_constraints cc WHERE cc.parent_object_id = c.object_id AND cc.parent_column_id = c.column_id
            UNION SELECT 'DF', 5 WHERE c.default_object_id <> 0
            UNION SELECT 'ID', 6 WHERE c.is_identity = 1) k), '') AS VARCHAR(30)) AS keys,
       (SELECT TOP (1) OBJECT_NAME(f.referenced_object_id) + '.' + COL_NAME(f.referenced_object_id, f.referenced_column_id)
        FROM sys.foreign_key_columns f WHERE f.parent_object_id = c.object_id AND f.parent_column_id = c.column_id) AS references_column,
       careerpath.fn_dd_property(c.object_id, c.column_id, N'MS_Description') AS description
FROM   careerpath.vw_dd_tables t
JOIN   sys.columns c ON c.object_id = t.object_id
LEFT   JOIN sys.default_constraints dc ON dc.object_id = c.default_object_id;
GO

-- 3. Constraints of every type with their definition (the rubric's PK, FK, UNIQUE, DEFAULT, CHECK).
CREATE VIEW careerpath.vw_dd_constraints AS
SELECT t.table_name, CAST(x.constraint_type AS VARCHAR(20)) AS constraint_type, x.constraint_name, x.columns, x.definition, x.type_order
FROM   careerpath.vw_dd_tables t
CROSS  APPLY (
    SELECT CAST(CASE kc.type WHEN 'PK' THEN 'PRIMARY KEY' ELSE 'UNIQUE' END AS VARCHAR(20)) AS constraint_type,
           kc.name COLLATE DATABASE_DEFAULT AS constraint_name,
           CAST((SELECT STRING_AGG(COL_NAME(ic.object_id, ic.column_id), ', ') WITHIN GROUP (ORDER BY ic.key_ordinal)
                 FROM sys.index_columns ic WHERE ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id) AS NVARCHAR(400)) COLLATE DATABASE_DEFAULT AS columns,
           CAST(NULL AS NVARCHAR(MAX)) COLLATE DATABASE_DEFAULT AS definition, CASE kc.type WHEN 'PK' THEN 1 ELSE 3 END AS type_order
    FROM sys.key_constraints kc WHERE kc.parent_object_id = t.object_id
    UNION ALL
    SELECT 'FOREIGN KEY', fk.name COLLATE DATABASE_DEFAULT,
           CAST((SELECT STRING_AGG(COL_NAME(f.parent_object_id, f.parent_column_id), ', ') WITHIN GROUP (ORDER BY f.constraint_column_id)
                 FROM sys.foreign_key_columns f WHERE f.constraint_object_id = fk.object_id) AS NVARCHAR(400)) COLLATE DATABASE_DEFAULT,
           CAST('REFERENCES ' + OBJECT_NAME(fk.referenced_object_id) + ' ('
                + (SELECT STRING_AGG(COL_NAME(f.referenced_object_id, f.referenced_column_id), ', ') WITHIN GROUP (ORDER BY f.constraint_column_id)
                   FROM sys.foreign_key_columns f WHERE f.constraint_object_id = fk.object_id)
                + ') ON DELETE ' + REPLACE(fk.delete_referential_action_desc, '_', ' ') AS NVARCHAR(MAX)) COLLATE DATABASE_DEFAULT, 2
    FROM sys.foreign_keys fk WHERE fk.parent_object_id = t.object_id
    UNION ALL
    SELECT 'UNIQUE (filtered)', i.name COLLATE DATABASE_DEFAULT,
           CAST((SELECT STRING_AGG(COL_NAME(ic.object_id, ic.column_id), ', ') WITHIN GROUP (ORDER BY ic.key_ordinal)
                 FROM sys.index_columns ic WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.is_included_column = 0) AS NVARCHAR(400)) COLLATE DATABASE_DEFAULT,
           CAST('WHERE ' + i.filter_definition AS NVARCHAR(MAX)) COLLATE DATABASE_DEFAULT, 3
    FROM sys.indexes i WHERE i.object_id = t.object_id AND i.is_unique = 1 AND i.has_filter = 1
    UNION ALL
    SELECT 'CHECK', cc.name COLLATE DATABASE_DEFAULT, CAST(COL_NAME(cc.parent_object_id, cc.parent_column_id) AS NVARCHAR(400)) COLLATE DATABASE_DEFAULT, CAST(cc.definition AS NVARCHAR(MAX)) COLLATE DATABASE_DEFAULT, 4
    FROM sys.check_constraints cc WHERE cc.parent_object_id = t.object_id
    UNION ALL
    SELECT 'DEFAULT', dc.name COLLATE DATABASE_DEFAULT, CAST(COL_NAME(dc.parent_object_id, dc.parent_column_id) AS NVARCHAR(400)) COLLATE DATABASE_DEFAULT, CAST(dc.definition AS NVARCHAR(MAX)) COLLATE DATABASE_DEFAULT, 5
    FROM sys.default_constraints dc WHERE dc.parent_object_id = t.object_id
) x;
GO

-- 4. Relationships: parent and child tables, columns, cardinality and delete rule.
--    One-to-one when the child's FK columns are also a PRIMARY KEY or UNIQUE key of the child.
CREATE VIEW careerpath.vw_dd_relationships AS
WITH fkc AS (
    SELECT fk.object_id, fk.name, fk.parent_object_id, fk.referenced_object_id, fk.delete_referential_action_desc,
           (SELECT COUNT(*) FROM sys.foreign_key_columns f WHERE f.constraint_object_id = fk.object_id) AS n_cols,
           (SELECT MIN(CAST(c.is_nullable AS INT)) FROM sys.foreign_key_columns f
            JOIN sys.columns c ON c.object_id = f.parent_object_id AND c.column_id = f.parent_column_id
            WHERE f.constraint_object_id = fk.object_id) AS any_nullable
    FROM sys.foreign_keys fk WHERE fk.schema_id = SCHEMA_ID('careerpath')
), uniq AS (
    SELECT fkc.object_id,
           CASE WHEN EXISTS (
                SELECT 1 FROM sys.indexes i
                WHERE i.object_id = fkc.parent_object_id AND i.is_unique = 1 AND i.has_filter = 0
                  AND (SELECT COUNT(*) FROM sys.index_columns ic WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.is_included_column = 0) = fkc.n_cols
                  AND NOT EXISTS (SELECT f.parent_column_id FROM sys.foreign_key_columns f WHERE f.constraint_object_id = fkc.object_id
                                  EXCEPT
                                  SELECT ic.column_id FROM sys.index_columns ic WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id))
                THEN 1 ELSE 0 END AS is_one_to_one
    FROM fkc
)
SELECT OBJECT_NAME(fkc.referenced_object_id) AS parent_table,
       CAST((SELECT STRING_AGG(COL_NAME(f.referenced_object_id, f.referenced_column_id), ', ') WITHIN GROUP (ORDER BY f.constraint_column_id)
             FROM sys.foreign_key_columns f WHERE f.constraint_object_id = fkc.object_id) AS NVARCHAR(400)) AS parent_columns,
       OBJECT_NAME(fkc.parent_object_id) AS child_table,
       CAST((SELECT STRING_AGG(COL_NAME(f.parent_object_id, f.parent_column_id), ', ') WITHIN GROUP (ORDER BY f.constraint_column_id)
             FROM sys.foreign_key_columns f WHERE f.constraint_object_id = fkc.object_id) AS NVARCHAR(400)) AS child_columns,
       fkc.name AS constraint_name,
       CAST(CASE WHEN fkc.parent_object_id = fkc.referenced_object_id THEN 'recursive (self)'
                 WHEN u.is_one_to_one = 1 THEN 'one-to-one' ELSE 'one-to-many' END AS VARCHAR(20)) AS relationship_type,
       CAST(CASE WHEN fkc.any_nullable = 1 THEN '0..1' ELSE '1' END
            + ' : ' + CASE WHEN u.is_one_to_one = 1 THEN '0..1' ELSE '0..N' END AS VARCHAR(12)) AS cardinality,
       CAST(fkc.any_nullable AS BIT) AS is_optional,
       REPLACE(fkc.delete_referential_action_desc, '_', ' ') AS on_delete
FROM   fkc JOIN uniq u ON u.object_id = fkc.object_id;
GO

-- 5. Stored procedures and functions with parameters, description and size.
CREATE VIEW careerpath.vw_dd_routines AS
SELECT o.name AS routine_name,
       CAST(CASE o.type WHEN 'P' THEN 'STORED PROCEDURE' WHEN 'FN' THEN 'SCALAR FUNCTION'
                        WHEN 'IF' THEN 'INLINE TABLE-VALUED FUNCTION' ELSE 'TABLE-VALUED FUNCTION' END AS VARCHAR(30)) AS routine_type,
       ISNULL((SELECT STRING_AGG(CAST(p.name + ' ' + TYPE_NAME(p.user_type_id)
                                 + CASE WHEN p.is_output = 1 THEN ' OUTPUT' ELSE '' END
                                 + CASE WHEN p.has_default_value = 1 THEN ' (optional)' ELSE '' END AS NVARCHAR(MAX)), ', ')
                      WITHIN GROUP (ORDER BY p.parameter_id)
               FROM sys.parameters p WHERE p.object_id = o.object_id AND p.parameter_id > 0), N'—') AS parameters,
       careerpath.fn_dd_property(o.object_id, 0, N'MS_Description') AS description,
       LEN(OBJECT_DEFINITION(o.object_id)) - LEN(REPLACE(OBJECT_DEFINITION(o.object_id), CHAR(10), '')) + 1 AS n_lines,
       CAST(CASE WHEN o.name LIKE 'sp_seed%' OR o.name = 'sp_purge_demo_data' THEN 1 ELSE 0 END AS BIT) AS is_demo_only
FROM   sys.objects o
WHERE  o.schema_id = SCHEMA_ID('careerpath') AND o.type IN ('P', 'FN', 'IF', 'TF');
GO

-- 6. Views with description.
CREATE VIEW careerpath.vw_dd_views AS
SELECT v.name AS view_name, careerpath.fn_dd_property(v.object_id, 0, N'MS_Description') AS description,
       LEN(OBJECT_DEFINITION(v.object_id)) - LEN(REPLACE(OBJECT_DEFINITION(v.object_id), CHAR(10), '')) + 1 AS n_lines
FROM   sys.views v WHERE v.schema_id = SCHEMA_ID('careerpath');
GO

-- 7. Triggers with table, events and description.
CREATE VIEW careerpath.vw_dd_triggers AS
SELECT tr.name AS trigger_name, OBJECT_NAME(tr.parent_id) AS table_name,
       CAST('AFTER ' + (SELECT STRING_AGG(te.type_desc, ', ') FROM sys.trigger_events te WHERE te.object_id = tr.object_id) AS VARCHAR(60)) AS fires_on,
       careerpath.fn_dd_property(tr.object_id, 0, N'MS_Description') AS description
FROM   sys.triggers tr JOIN sys.tables t ON t.object_id = tr.parent_id
WHERE  t.schema_id = SCHEMA_ID('careerpath');
GO

-- 8. Source code of any procedure, function, view or trigger (shown on the Database page).
CREATE VIEW careerpath.vw_dd_source AS
SELECT o.name AS object_name, o.type_desc AS object_type, OBJECT_DEFINITION(o.object_id) AS source_code
FROM   sys.objects o
WHERE  o.schema_id = SCHEMA_ID('careerpath') AND o.type IN ('P', 'FN', 'IF', 'TF', 'V', 'TR');
GO

-- 9. Object counts for the rubric (constraints, relationships, procedures, views).
CREATE VIEW careerpath.vw_dd_summary AS
SELECT v.seq, v.object_type, v.n FROM (VALUES
    (1,  'Tables',                        (SELECT COUNT(*) FROM sys.tables WHERE schema_id = SCHEMA_ID('careerpath'))),
    (2,  'PRIMARY KEY constraints',       (SELECT COUNT(*) FROM sys.key_constraints WHERE schema_id = SCHEMA_ID('careerpath') AND type = 'PK')),
    (3,  'FOREIGN KEY constraints',       (SELECT COUNT(*) FROM sys.foreign_keys WHERE schema_id = SCHEMA_ID('careerpath'))),
    (4,  'UNIQUE constraints',            (SELECT COUNT(*) FROM sys.key_constraints WHERE schema_id = SCHEMA_ID('careerpath') AND type = 'UQ')),
    (5,  'UNIQUE filtered indexes',       (SELECT COUNT(*) FROM sys.indexes i JOIN sys.tables t ON t.object_id = i.object_id
                                           WHERE t.schema_id = SCHEMA_ID('careerpath') AND i.is_unique = 1 AND i.has_filter = 1)),
    (6,  'DEFAULT constraints',           (SELECT COUNT(*) FROM sys.default_constraints WHERE schema_id = SCHEMA_ID('careerpath'))),
    (7,  'CHECK constraints',             (SELECT COUNT(*) FROM sys.check_constraints WHERE schema_id = SCHEMA_ID('careerpath'))),
    (8,  'Stored procedures',             (SELECT COUNT(*) FROM sys.procedures WHERE schema_id = SCHEMA_ID('careerpath'))),
    (9,  'Functions',                     (SELECT COUNT(*) FROM sys.objects WHERE schema_id = SCHEMA_ID('careerpath') AND type IN ('FN', 'IF', 'TF'))),
    (10, 'Views',                         (SELECT COUNT(*) FROM sys.views WHERE schema_id = SCHEMA_ID('careerpath'))),
    (11, 'Triggers',                      (SELECT COUNT(*) FROM sys.triggers tr JOIN sys.tables t ON t.object_id = tr.parent_id WHERE t.schema_id = SCHEMA_ID('careerpath'))),
    (12, 'Columns with a description',    (SELECT COUNT(*) FROM careerpath.vw_dd_columns WHERE description IS NOT NULL)),
    (13, 'Columns',                       (SELECT COUNT(*) FROM careerpath.vw_dd_columns))
) v(seq, object_type, n);
GO

EXEC sys.sp_addextendedproperty N'MS_Description', N'Reads an extended property (MS_Description, Module) of an object or column.', N'SCHEMA', N'careerpath', N'FUNCTION', N'fn_dd_property';
EXEC sys.sp_addextendedproperty N'MS_Description', N'DDR: tables with module, description, columns and rows.', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_tables';
EXEC sys.sp_addextendedproperty N'MS_Description', N'DDR: every column with data type, nullability, keys, default, reference and description.', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_columns';
EXEC sys.sp_addextendedproperty N'MS_Description', N'DDR: every PRIMARY KEY, FOREIGN KEY, UNIQUE, DEFAULT and CHECK constraint with its definition.', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_constraints';
EXEC sys.sp_addextendedproperty N'MS_Description', N'LMR: every relationship with parent, child, type, cardinality and delete rule.', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_relationships';
EXEC sys.sp_addextendedproperty N'MS_Description', N'DDR: stored procedures and functions with parameters and description.', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_routines';
EXEC sys.sp_addextendedproperty N'MS_Description', N'DDR: views with description.', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_views';
EXEC sys.sp_addextendedproperty N'MS_Description', N'DDR: triggers with table, events and rule.', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_triggers';
EXEC sys.sp_addextendedproperty N'MS_Description', N'Source code of every procedure, function, view and trigger.', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_source';
EXEC sys.sp_addextendedproperty N'MS_Description', N'Object counts for the rubric (constraints, relationships, procedures, views).', N'SCHEMA', N'careerpath', N'VIEW', N'vw_dd_summary';
GO
