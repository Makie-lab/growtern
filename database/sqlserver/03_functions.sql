/* =============================================================================
   03_functions.sql — user-defined functions (T-SQL)
   Scalar functions return one value; inline table-valued functions (TVF)
   return a table and can be joined like a view with parameters.
   The AHP matrix arithmetic is set-based and lives in procedure
   careerpath.sp_compute_ahp (05_procedures.sql), so that the model build and
   the bootstrap use exactly the same code.
   ========================================================================== */
SET NOCOUNT ON;
GO

-- fn_numbers: 1..@n (portable replacement for GENERATE_SERIES).
CREATE FUNCTION careerpath.fn_numbers (@n INT)
RETURNS TABLE AS RETURN
    SELECT TOP (CASE WHEN @n > 0 THEN @n ELSE 0 END)
           CAST(ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS INT) AS n
    FROM sys.all_objects a CROSS JOIN sys.all_objects b;
GO

-- fn_seeded_unit: reproducible pseudo-random number in [0, 1) from a seed and a key.
-- Used for the seeded bootstrap resamples and the seeded profile selection.
CREATE FUNCTION careerpath.fn_seeded_unit (@seed INT, @key VARCHAR(100))
RETURNS FLOAT WITH SCHEMABINDING AS
BEGIN
    RETURN CAST(CAST(SUBSTRING(HASHBYTES('SHA2_256', CONCAT(@seed, '|', @key)), 1, 4) AS BIGINT) & 0x7FFFFFFF AS FLOAT) / 2147483648.0;
END;
GO

-- fn_saaty_value: Table 3.6, frequency ratio (>= 1, two decimals) -> Saaty 1..9.
CREATE FUNCTION careerpath.fn_saaty_value (@ratio DECIMAL(12,2))
RETURNS SMALLINT AS
BEGIN
    RETURN (SELECT saaty_value FROM careerpath.saaty_scale
            WHERE ROUND(@ratio, 2) >= ratio_min AND (ratio_max IS NULL OR ROUND(@ratio, 2) <= ratio_max));
END;
GO

-- fn_pairwise_entry: Section 3.6.2 rule for one matrix entry a_ij.
--   r_ij = (F(i)+1)/(F(j)+1), rounded half up to two decimals.
--   r_ij >= 1 -> a_ij = Saaty(r_ij); otherwise a_ij = 1 / Saaty(inverse ratio).
CREATE FUNCTION careerpath.fn_pairwise_entry (@fi INT, @fj INT)
RETURNS FLOAT AS
BEGIN
    DECLARE @r DECIMAL(12,2) = ROUND(CAST(@fi + 1 AS DECIMAL(18,8)) / (@fj + 1), 2);
    IF @r >= 1 RETURN careerpath.fn_saaty_value(@r);
    RETURN 1.0 / careerpath.fn_saaty_value(ROUND(CAST(@fj + 1 AS DECIMAL(18,8)) / (@fi + 1), 2));
END;
GO

-- fn_required_level: Section 3.6.5 steps 4 and 5.
CREATE FUNCTION careerpath.fn_required_level (@l_post SMALLINT, @l_fw SMALLINT, @n_listing INT)
RETURNS SMALLINT AS
BEGIN
    DECLARE @r INT =
        CASE WHEN @n_listing < 5 OR @l_post IS NULL THEN ISNULL(@l_fw, 3)
             WHEN @l_fw IS NULL OR ABS(@l_post - @l_fw) <= 1 THEN @l_post
             ELSE CAST(ROUND((@l_post + @l_fw) / 2.0, 0) AS INT) END;
    RETURN CASE WHEN @r < 2 THEN 2 WHEN @r > 4 THEN 4 ELSE @r END;
END;
GO

-- fn_competency_scores: composite score C_i,p of one respondent (Section 3.6.6)
--   @variant 'FULL'  : C = (1-gw)·A + gw·G  (gw = 0.5 is the system rule)
--            'SELF'  : C = A                (input baseline, Section 3.6.7)
--            'GRADE' : C = G if a passed mapped course exists, else A
--   G = mean converted grade of mapped courses that have a final grade.
CREATE FUNCTION careerpath.fn_competency_scores (@uuid UNIQUEIDENTIFIER, @variant VARCHAR(5), @grade_weight FLOAT)
RETURNS TABLE AS RETURN
    WITH g AS (
        SELECT m.competency_id, AVG(CAST(gc.converted_score AS FLOAT)) AS g
        FROM   careerpath.course_competency_map m
        JOIN   careerpath.course_grades cg ON cg.course_id = m.course_id
                                          AND cg.respondent_uuid = @uuid
                                          AND cg.grade_status = 'graded'
        JOIN   careerpath.grade_conversion gc ON gc.pup_grade = cg.pup_grade
        GROUP  BY m.competency_id
    )
    SELECT c.competency_id,
           CAST(sr.rating AS FLOAT) AS a_score,
           g.g                      AS g_score,
           CASE WHEN @variant = 'SELF' OR g.g IS NULL THEN CAST(sr.rating AS FLOAT)
                WHEN @variant = 'GRADE'               THEN g.g
                ELSE (1 - @grade_weight) * sr.rating + @grade_weight * g.g END AS c_score
    FROM   careerpath.competencies c
    JOIN   careerpath.self_ratings sr ON sr.competency_id = c.competency_id AND sr.respondent_uuid = @uuid
    LEFT   JOIN g ON g.competency_id = c.competency_id;
GO

-- fn_sus_score: Part V formula. NULL until all ten SUS items are answered.
CREATE FUNCTION careerpath.fn_sus_score (@uuid UNIQUEIDENTIFIER)
RETURNS DECIMAL(5,1) AS
BEGIN
    RETURN (SELECT CASE WHEN COUNT(*) = 10 THEN
                        2.5 * SUM(CASE WHEN item_no % 2 = 1 THEN response - 1 ELSE 5 - response END) END
            FROM careerpath.sus_responses
            WHERE respondent_uuid = @uuid AND item_no BETWEEN 1 AND 10);
END;
GO

-- fn_active_model: id of the active weight model (NULL if none).
CREATE FUNCTION careerpath.fn_active_model ()
RETURNS INT AS
BEGIN
    RETURN (SELECT model_id FROM careerpath.model_versions WHERE is_active = 1);
END;
GO

-- fn_block_sizes: block sizes of Questionnaire C, Section 5, with the cumulative last code.
CREATE FUNCTION careerpath.fn_block_sizes (@panel_size INT)
RETURNS TABLE AS RETURN
    SELECT v.block_no, v.size, SUM(v.size) OVER (ORDER BY v.block_no ROWS UNBOUNDED PRECEDING) AS last_code
    FROM (VALUES (5,1,6),(5,2,6),(5,3,6),(5,4,6),(5,5,6),
                 (6,1,5),(6,2,5),(6,3,5),(6,4,5),(6,5,5),(6,6,5),
                 (7,1,5),(7,2,4),(7,3,4),(7,4,5),(7,5,4),(7,6,4),(7,7,4),
                 (8,1,3),(8,2,4),(8,3,4),(8,4,4),(8,5,3),(8,6,4),(8,7,4),(8,8,4)) v(panel, block_no, size)
    WHERE v.panel = @panel_size;
GO

/* ---------------------------------------------------------------------------
   Distribution helpers used by the analysis views. They are cross-checks for
   the defense; the statistical software named in the paper stays the reported
   source.
   ------------------------------------------------------------------------ */

-- Standard normal CDF (Abramowitz & Stegun 7.1.26, |error| < 1.5e-7).
CREATE FUNCTION careerpath.fn_normal_cdf (@z FLOAT)
RETURNS FLOAT AS
BEGIN
    IF @z IS NULL RETURN NULL;
    DECLARE @x FLOAT = ABS(@z) / SQRT(2.0);
    DECLARE @t FLOAT = 1.0 / (1.0 + 0.3275911 * @x);
    DECLARE @y FLOAT = 1.0 - (((((1.061405429 * @t - 1.453152027) * @t) + 1.421413741) * @t - 0.284496736) * @t + 0.254829592) * @t * EXP(-@x * @x);
    RETURN CASE WHEN @z >= 0 THEN 0.5 * (1 + @y) ELSE 0.5 * (1 - @y) END;
END;
GO

-- log Gamma (Lanczos approximation); T-SQL has no built-in.
CREATE FUNCTION careerpath.fn_lgamma (@x FLOAT)
RETURNS FLOAT AS
BEGIN
    DECLARE @y FLOAT = @x, @tmp FLOAT = @x + 5.5, @ser FLOAT = 1.000000000190015;
    SET @tmp = @tmp - (@x + 0.5) * LOG(@tmp);
    SET @y += 1; SET @ser += 76.18009172947146 / @y;
    SET @y += 1; SET @ser += -86.50532032941677 / @y;
    SET @y += 1; SET @ser += 24.01409824083091 / @y;
    SET @y += 1; SET @ser += -1.231739572450155 / @y;
    SET @y += 1; SET @ser += 0.1208650973866179e-2 / @y;
    SET @y += 1; SET @ser += -0.5395239384953e-5 / @y;
    RETURN -@tmp + LOG(2.5066282746310005 * @ser / @x);
END;
GO

-- Regularised incomplete beta I_x(a, b) by continued fraction (Numerical Recipes).
CREATE FUNCTION careerpath.fn_incomplete_beta (@px FLOAT, @pa FLOAT, @pb FLOAT)
RETURNS FLOAT AS
BEGIN
    IF @px <= 0 RETURN 0;
    IF @px >= 1 RETURN 1;
    DECLARE @x FLOAT = @px, @a FLOAT = @pa, @b FLOAT = @pb, @swap BIT = 0;
    IF @x > (@a + 1) / (@a + @b + 2) SELECT @swap = 1, @x = 1 - @px, @a = @pb, @b = @pa;
    DECLARE @bt FLOAT = EXP(careerpath.fn_lgamma(@a + @b) - careerpath.fn_lgamma(@a) - careerpath.fn_lgamma(@b) + @a * LOG(@x) + @b * LOG(1 - @x));
    DECLARE @c FLOAT = 1, @d FLOAT = 1 - (@a + @b) * @x / (@a + 1), @h FLOAT, @aa FLOAT, @del FLOAT, @m INT = 1, @m2 INT;
    IF ABS(@d) < 1e-300 SET @d = 1e-300;
    SET @d = 1 / @d; SET @h = @d;
    WHILE @m <= 300
    BEGIN
        SET @m2 = 2 * @m;
        SET @aa = @m * (@b - @m) * @x / ((@a + @m2 - 1) * (@a + @m2));
        SET @d = 1 + @aa * @d; IF ABS(@d) < 1e-300 SET @d = 1e-300;
        SET @c = 1 + @aa / @c; IF ABS(@c) < 1e-300 SET @c = 1e-300;
        SET @d = 1 / @d; SET @h = @h * @d * @c;
        SET @aa = -(@a + @m) * (@a + @b + @m) * @x / ((@a + @m2) * (@a + @m2 + 1));
        SET @d = 1 + @aa * @d; IF ABS(@d) < 1e-300 SET @d = 1e-300;
        SET @c = 1 + @aa / @c; IF ABS(@c) < 1e-300 SET @c = 1e-300;
        SET @d = 1 / @d; SET @del = @d * @c; SET @h = @h * @del;
        IF ABS(@del - 1) < 1e-12 BREAK;
        SET @m += 1;
    END;
    SET @h = @bt * @h / @a;
    RETURN CASE WHEN @swap = 1 THEN 1 - @h ELSE @h END;
END;
GO

-- Student t cumulative distribution P(T <= t) with df degrees of freedom.
CREATE FUNCTION careerpath.fn_t_cdf (@t FLOAT, @df FLOAT)
RETURNS FLOAT AS
BEGIN
    IF @t IS NULL OR @df IS NULL OR @df <= 0 RETURN NULL;
    DECLARE @ib FLOAT = careerpath.fn_incomplete_beta(@df / (@df + @t * @t), @df / 2, 0.5);
    RETURN CASE WHEN @t >= 0 THEN 1 - 0.5 * @ib ELSE 0.5 * @ib END;
END;
GO

-- Quantile of the t distribution (e.g. 0.975 for a 95% CI) by bisection.
CREATE FUNCTION careerpath.fn_t_quantile (@prob FLOAT, @df FLOAT)
RETURNS FLOAT AS
BEGIN
    IF @df IS NULL OR @df <= 0 RETURN NULL;
    DECLARE @lo FLOAT = -50, @hi FLOAT = 50, @mid FLOAT, @i INT = 1;
    WHILE @i <= 100
    BEGIN
        SET @mid = (@lo + @hi) / 2;
        IF careerpath.fn_t_cdf(@mid, @df) < @prob SET @lo = @mid; ELSE SET @hi = @mid;
        SET @i += 1;
    END;
    RETURN (@lo + @hi) / 2;
END;
GO

-- Inverse of the standard normal CDF (Acklam's algorithm, relative error < 1.2e-9).
-- Used for the Shapiro-Wilk coefficients m_i = Phi^-1((i - 3/8) / (n + 1/4)).
CREATE FUNCTION careerpath.fn_normal_quantile (@p FLOAT)
RETURNS FLOAT AS
BEGIN
    IF @p IS NULL OR @p <= 0 OR @p >= 1 RETURN NULL;
    DECLARE @q FLOAT, @r FLOAT, @plow FLOAT = 0.02425;
    IF @p < @plow
    BEGIN
        SET @q = SQRT(-2 * LOG(@p));
        RETURN (((((-7.784894002430293e-03 * @q - 3.223964580411365e-01) * @q - 2.400758277161838e+00) * @q - 2.549732539343734e+00) * @q + 4.374664141464968e+00) * @q + 2.938163982698783e+00)
             / ((((7.784695709041462e-03 * @q + 3.224671290700398e-01) * @q + 2.445134137142996e+00) * @q + 3.754408661907416e+00) * @q + 1);
    END;
    IF @p > 1 - @plow
    BEGIN
        SET @q = SQRT(-2 * LOG(1 - @p));
        RETURN -(((((-7.784894002430293e-03 * @q - 3.223964580411365e-01) * @q - 2.400758277161838e+00) * @q - 2.549732539343734e+00) * @q + 4.374664141464968e+00) * @q + 2.938163982698783e+00)
             / ((((7.784695709041462e-03 * @q + 3.224671290700398e-01) * @q + 2.445134137142996e+00) * @q + 3.754408661907416e+00) * @q + 1);
    END;
    SET @q = @p - 0.5; SET @r = @q * @q;
    RETURN (((((-3.969683028665376e+01 * @r + 2.209460984245205e+02) * @r - 2.759285104469687e+02) * @r + 1.383577518672690e+02) * @r - 3.066479806614716e+01) * @r + 2.506628277459239e+00) * @q
         / (((((-5.447609879822406e+01 * @r + 1.615858368580409e+02) * @r - 1.556989798598866e+02) * @r + 6.680131188771972e+01) * @r - 1.328068155288572e+01) * @r + 1);
END;
GO

-- F distribution: P(F <= x) with d1 and d2 degrees of freedom.
CREATE FUNCTION careerpath.fn_f_cdf (@x FLOAT, @d1 FLOAT, @d2 FLOAT)
RETURNS FLOAT AS
BEGIN
    IF @x IS NULL OR @d1 IS NULL OR @d2 IS NULL OR @d1 <= 0 OR @d2 <= 0 RETURN NULL;
    IF @x <= 0 RETURN 0;
    RETURN careerpath.fn_incomplete_beta(@d1 * @x / (@d1 * @x + @d2), @d1 / 2, @d2 / 2);
END;
GO

-- Quantile of the F distribution (e.g. 0.975 for a 95% interval) by bisection.
-- Used for the 95% confidence interval of ICC(1,k) (Section 3.6.8).
CREATE FUNCTION careerpath.fn_f_quantile (@prob FLOAT, @d1 FLOAT, @d2 FLOAT)
RETURNS FLOAT AS
BEGIN
    IF @prob IS NULL OR @prob <= 0 OR @prob >= 1 OR @d1 <= 0 OR @d2 <= 0 RETURN NULL;
    DECLARE @lo FLOAT = 0, @hi FLOAT = 1, @mid FLOAT, @i INT = 1;
    WHILE careerpath.fn_f_cdf(@hi, @d1, @d2) < @prob AND @hi < 1e7 SET @hi = @hi * 2;
    WHILE @i <= 200
    BEGIN
        SET @mid = (@lo + @hi) / 2;
        IF careerpath.fn_f_cdf(@mid, @d1, @d2) < @prob SET @lo = @mid; ELSE SET @hi = @mid;
        SET @i += 1;
    END;
    RETURN (@lo + @hi) / 2;
END;
GO

-- p-value of the Shapiro-Wilk W statistic (Royston 1992 / 1995, algorithm AS R94,
-- the method used by SPSS, R and SciPy). W itself is computed in vw_sus_normality.
CREATE FUNCTION careerpath.fn_shapiro_wilk_p (@w FLOAT, @n INT)
RETURNS FLOAT AS
BEGIN
    IF @w IS NULL OR @n IS NULL OR @n < 3 RETURN NULL;
    IF @w >= 1 RETURN 1;
    IF @n = 3
    BEGIN
        DECLARE @p3 FLOAT = 6 / PI() * (ASIN(SQRT(@w)) - ASIN(SQRT(0.75)));
        RETURN CASE WHEN @p3 < 0 THEN 0 ELSE @p3 END;
    END;
    DECLARE @w1 FLOAT = LOG(1 - @w), @m FLOAT, @s FLOAT, @z FLOAT, @x FLOAT = @n, @gamma FLOAT;
    IF @n <= 11
    BEGIN
        SET @gamma = -2.273 + 0.459 * @x;
        IF @w1 >= @gamma RETURN 0;    -- W far below the null distribution
        SET @m = 0.544 - 0.39978 * @x + 0.025054 * @x * @x - 0.0006714 * @x * @x * @x;
        SET @s = EXP(1.3822 - 0.77857 * @x + 0.062767 * @x * @x - 0.0020322 * @x * @x * @x);
        SET @z = (-LOG(@gamma - @w1) - @m) / @s;
    END
    ELSE
    BEGIN
        SET @x = LOG(@n);
        SET @m = -1.5861 - 0.31082 * @x - 0.083751 * @x * @x + 0.0038915 * @x * @x * @x;
        SET @s = EXP(-0.4803 - 0.082676 * @x + 0.0030302 * @x * @x);
        SET @z = (@w1 - @m) / @s;
    END;
    RETURN 1 - careerpath.fn_normal_cdf(@z);
END;
GO
