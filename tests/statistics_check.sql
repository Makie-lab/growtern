/* =============================================================================
   Statistics check: the Shapiro-Wilk computation of careerpath.vw_sus_normality
   (same SQL, fed with fixed samples) against SciPy 1.17 scipy.stats.shapiro,
   to four decimals, for n = 3 to 25 and one skewed sample.
     sqlcmd -S localhost -U sa -P <password> -C -d careerpath -i tests/statistics_check.sql
   The ICC(1,k) interval, t-test, Friedman and Wilcoxon results were compared with
   SciPy on the demo data (docs/STORED_PROCEDURES.md, section D).
   ========================================================================== */
SET NOCOUNT ON;
IF OBJECT_ID('tempdb..#samples') IS NOT NULL DROP TABLE #samples;
CREATE TABLE #samples (grp VARCHAR(10), x FLOAT);
INSERT INTO #samples (grp, x) VALUES
    ('n03', 55.9),
    ('n03', 56.2),
    ('n03', 78.0),
    ('n04', 42.5),
    ('n04', 68.3),
    ('n04', 42.9),
    ('n04', 83.2),
    ('n05', 72.4),
    ('n05', 86.3),
    ('n05', 63.9),
    ('n05', 74.8),
    ('n05', 66.6),
    ('n06', 61.1),
    ('n06', 71.7),
    ('n06', 54.9),
    ('n06', 65.7),
    ('n06', 78.4),
    ('n06', 70.7),
    ('n07', 65.1),
    ('n07', 96.3),
    ('n07', 70.7),
    ('n07', 63.0),
    ('n07', 71.9),
    ('n07', 63.7),
    ('n07', 65.4),
    ('n09', 65.8),
    ('n09', 94.3),
    ('n09', 70.3),
    ('n09', 72.1),
    ('n09', 78.1),
    ('n09', 94.2),
    ('n09', 67.3),
    ('n09', 62.5),
    ('n09', 99.7),
    ('n11', 52.5),
    ('n11', 65.6),
    ('n11', 78.0),
    ('n11', 97.4),
    ('n11', 58.6),
    ('n11', 40.9),
    ('n11', 77.9),
    ('n11', 63.7),
    ('n11', 65.4),
    ('n11', 75.5),
    ('n11', 72.7),
    ('n12', 73.5),
    ('n12', 64.8),
    ('n12', 85.5),
    ('n12', 88.1),
    ('n12', 70.4),
    ('n12', 64.6),
    ('n12', 78.8),
    ('n12', 75.7),
    ('n12', 57.5),
    ('n12', 64.5),
    ('n12', 82.6),
    ('n12', 68.8),
    ('n15', 66.1),
    ('n15', 72.5),
    ('n15', 69.6),
    ('n15', 70.0),
    ('n15', 46.8),
    ('n15', 91.0),
    ('n15', 72.4),
    ('n15', 59.5),
    ('n15', 81.8),
    ('n15', 73.7),
    ('n15', 70.2),
    ('n15', 82.6),
    ('n15', 97.1),
    ('n15', 76.6),
    ('n15', 89.0),
    ('n25', 95.9),
    ('n25', 57.7),
    ('n25', 63.7),
    ('n25', 79.3),
    ('n25', 49.5),
    ('n25', 66.8),
    ('n25', 85.5),
    ('n25', 82.5),
    ('n25', 77.0),
    ('n25', 47.3),
    ('n25', 98.2),
    ('n25', 76.6),
    ('n25', 79.2),
    ('n25', 75.9),
    ('n25', 49.4),
    ('n25', 52.8),
    ('n25', 55.4),
    ('n25', 93.0),
    ('n25', 60.0),
    ('n25', 67.1),
    ('n25', 66.9),
    ('n25', 76.9),
    ('n25', 76.0),
    ('n25', 73.2),
    ('n25', 54.9),
    ('skewed8', 1),
    ('skewed8', 1),
    ('skewed8', 2),
    ('skewed8', 2),
    ('skewed8', 3),
    ('skewed8', 5),
    ('skewed8', 9),
    ('skewed8', 20);
IF OBJECT_ID('tempdb..#expected') IS NOT NULL DROP TABLE #expected;
CREATE TABLE #expected (grp VARCHAR(10), w DECIMAL(6,4), p DECIMAL(6,4));
INSERT INTO #expected (grp, w, p) VALUES
    ('n03', 0.7602, 0.0226),
    ('n04', 0.8614, 0.2653),
    ('n05', 0.9357, 0.6355),
    ('n06', 0.9846, 0.9720),
    ('n07', 0.7002, 0.0037),
    ('n09', 0.8676, 0.1159),
    ('n11', 0.9741, 0.9246),
    ('n12', 0.9632, 0.8277),
    ('n15', 0.9684, 0.8338),
    ('n25', 0.9579, 0.3737),
    ('skewed8', 0.7262, 0.0044);
IF OBJECT_ID('tempdb..#got') IS NOT NULL DROP TABLE #got;
CREATE TABLE #got (grp VARCHAR(10), n INT, shapiro_w DECIMAL(6,4), shapiro_p DECIMAL(6,4), is_normal BIT);
WITH s AS (SELECT grp, CAST(x AS FLOAT) AS x FROM #samples), o AS (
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
INSERT INTO #got SELECT grp, n, CAST(ROUND(w, 4) AS DECIMAL(6,4)) AS shapiro_w,
       CAST(ROUND(careerpath.fn_shapiro_wilk_p(w, n), 4) AS DECIMAL(6,4)) AS shapiro_p,
       CAST(CASE WHEN careerpath.fn_shapiro_wilk_p(w, n) >= 0.05 THEN 1 ELSE 0 END AS BIT) AS is_normal
FROM   w;
SELECT CASE WHEN g.shapiro_w = e.w AND ABS(g.shapiro_p - e.p) <= 0.0001 THEN 'PASS' ELSE 'FAIL' END AS result,
       e.grp AS sample, g.n, g.shapiro_w, e.w AS scipy_w, g.shapiro_p, e.p AS scipy_p
FROM   #expected e LEFT JOIN #got g ON g.grp = e.grp ORDER BY e.grp;
SELECT SUM(CASE WHEN g.shapiro_w = e.w AND ABS(g.shapiro_p - e.p) <= 0.0001 THEN 1 ELSE 0 END) AS passed, COUNT(*) AS total
FROM   #expected e LEFT JOIN #got g ON g.grp = e.grp;
