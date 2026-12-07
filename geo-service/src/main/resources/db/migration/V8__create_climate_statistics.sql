CREATE VIEW h3_climate_annual AS

WITH monthly AS (
    SELECT *,
        EXTRACT(DAY FROM (
            make_date(year, month, 1)
            + INTERVAL '1 month'
            - INTERVAL '1 day'
        )) AS days_in_month,

        LEAST(
            temperature_c_coverage,
            temperature_max_c_coverage,
            temperature_min_c_coverage,
            precipitation_mm_coverage,
            sunshine_hours_coverage
        ) AS coverage

    FROM h3_climate_monthly
)

SELECT
    h3_id,
    year,

    CASE WHEN COUNT(temperature_c) = 12 THEN
        SUM(temperature_c * days_in_month)
        / SUM(days_in_month)
    END AS annual_temperature_c,

    CASE WHEN COUNT(temperature_max_c) = 12 THEN
        SUM(temperature_max_c * days_in_month)
        / SUM(days_in_month)
    END AS annual_temperature_max_c,

    CASE WHEN COUNT(temperature_min_c) = 12 THEN
        SUM(temperature_min_c * days_in_month)
        / SUM(days_in_month)
    END AS annual_temperature_min_c,

    CASE WHEN COUNT(precipitation_mm) = 12 THEN
        SUM(precipitation_mm)
    END AS annual_precipitation_mm,

    CASE WHEN COUNT(sunshine_hours) = 12 THEN
        SUM(sunshine_hours)
    END AS annual_sunshine_hours,

    CASE WHEN COUNT(temperature_c)
        FILTER (WHERE month BETWEEN 4 AND 10) = 7 THEN
        SUM(temperature_c * days_in_month)
            FILTER (WHERE month BETWEEN 4 AND 10)
        /
        SUM(days_in_month)
            FILTER (WHERE month BETWEEN 4 AND 10)
    END AS vegetation_temperature_c,

    CASE WHEN COUNT(precipitation_mm)
        FILTER (WHERE month BETWEEN 4 AND 10) = 7 THEN
        SUM(precipitation_mm)
            FILTER (WHERE month BETWEEN 4 AND 10)
    END AS vegetation_precipitation_mm,

    CASE WHEN COUNT(sunshine_hours)
        FILTER (WHERE month BETWEEN 4 AND 10) = 7 THEN
        SUM(sunshine_hours)
            FILTER (WHERE month BETWEEN 4 AND 10)
    END AS vegetation_sunshine_hours,

    COUNT(*) FILTER (
        WHERE temperature_c IS NOT NULL
          AND temperature_max_c IS NOT NULL
          AND temperature_min_c IS NOT NULL
          AND precipitation_mm IS NOT NULL
          AND sunshine_hours IS NOT NULL
    ) AS valid_months,

    AVG(coverage) AS average_coverage,
    MIN(coverage) AS minimum_coverage

FROM monthly
GROUP BY h3_id, year;


CREATE VIEW h3_climate_longterm AS

SELECT
    h3_id,

    2015 AS period_start,
    2024 AS period_end,

    COUNT(*) FILTER (
        WHERE valid_months = 12
    ) AS valid_years,

    AVG(annual_temperature_c)
        FILTER (WHERE valid_months = 12)
        AS mean_annual_temperature_c,

    AVG(annual_temperature_max_c)
        FILTER (WHERE valid_months = 12)
        AS mean_annual_temperature_max_c,

    AVG(annual_temperature_min_c)
        FILTER (WHERE valid_months = 12)
        AS mean_annual_temperature_min_c,

    AVG(annual_precipitation_mm)
        FILTER (WHERE valid_months = 12)
        AS mean_annual_precipitation_mm,

    AVG(annual_sunshine_hours)
        FILTER (WHERE valid_months = 12)
        AS mean_annual_sunshine_hours,

    AVG(vegetation_temperature_c)
        FILTER (WHERE valid_months = 12)
        AS mean_vegetation_temperature_c,

    AVG(vegetation_precipitation_mm)
        FILTER (WHERE valid_months = 12)
        AS mean_vegetation_precipitation_mm,

    AVG(vegetation_sunshine_hours)
        FILTER (WHERE valid_months = 12)
        AS mean_vegetation_sunshine_hours,

    STDDEV_POP(annual_precipitation_mm)
        FILTER (WHERE valid_months = 12)
        AS annual_precipitation_stddev_mm,

    STDDEV_POP(annual_temperature_c)
        FILTER (WHERE valid_months = 12)
        AS annual_temperature_stddev_c,

    AVG(average_coverage) AS average_coverage,
    MIN(minimum_coverage) AS minimum_coverage

FROM h3_climate_annual
WHERE year BETWEEN 2015 AND 2024
GROUP BY h3_id;
