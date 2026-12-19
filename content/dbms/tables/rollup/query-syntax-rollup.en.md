---
type: dbms
title: Query and select aggregates with rollup()
weight: 40
toc: true
description: Set the time unit and origin, then check how the column, filters, tags, and NULL handling affect the result.
nextstep: tables/rollup/conditional-rollup
aliases:
  - /dbms/tag-rollup-usage/query-syntax-rollup/
  - /dbms/tag-rollup-usage/week-month-year-timezone-rollup/
  - /dbms-9.0/tag-rollup-usage/query-syntax-rollup/
  - /dbms-9.0/tag-rollup-usage/week-month-year-timezone-rollup/
---

{{< dbms_since >}}

Read 1-second temperature statistics in 1-minute intervals. Set the overall time range and the
width of one result row separately. This exercise queries 2 minutes to get two 1-minute intervals
for `TEMP_01`.

| Problem | Where to check |
|---|---|
| Results are combined across sensors | Check that `GROUP BY` includes the name |
| Several ROLLUPs have the same interval but different averages | Compare target paths, hints and NULL samples in [Candidates and conditions](#rollup-pick) |
| Variance and standard deviation are needed | Calculate using [COUNT, SUM and SUMSQ](#query-sumsq-stddev-rollup) |
| Week or month boundaries differ | Check the [origin and connection time zone](#query-week-month-year-day-timezone-origin-rollup) |

<a id="query-syntax-rollup"></a>

## Explicit ROLLUP queries {#explicit-rollup-queries}

```text
rollup(time_unit, period, basetime_column [, origin])
```

| Argument | Meaning and scope |
|---|---|
| time_unit | SECOND/SEC, MINUTE/MIN, HOUR, DAY, WEEK, MONTH, YEAR (case-insensitive) |
| period | Positive integer literal. Column names and parameter placeholders are not allowed. |
| basetime_column | BASETIME column of the source time-axis TAG |
| origin | If omitted, the default origin reflects the time zone offset. Explicit values have unit-specific restrictions. |

The result is a DATETIME bucket. Finer detail than the minimum stored aggregation interval cannot be
reconstructed. If no applicable ROLLUP exists, the query fails instead of automatically falling back
to a raw scan. Write a separate DATE_TRUNC/DATE_BIN + GROUP BY query for source aggregation.

## Preparation and basic queries {#preparation-and-basic-queries}

```sql
CREATE TAG TABLE ch6_query (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_query_sec ON ch6_query(value) INTERVAL 1 SEC;
INSERT INTO ch6_query VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_query VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_query VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_query VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_query);
ALTER ROLLUP ch6_query_sec FORCE;

SELECT name, rollup('min', 1, time) AS bucket,
       COUNT(value), SUM(value), MIN(value), MAX(value), AVG(value)
  FROM ch6_query
 WHERE time >= TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time < TO_DATE('2026-01-01 00:02:00', 'YYYY-MM-DD HH24:MI:SS')
 GROUP BY name, bucket ORDER BY name, bucket;
```

At 00:00, TEMP_01 has COUNT=2, SUM=30 and AVG=15. At 00:01, it has 1, 30 and 30. TEMP_02 has 1,
100 and 100 at 00:00. If SELECT returns name, include name in GROUP BY too. Omitting name combines
multiple tags. Keep sensors with different units separate.

<a id="rollup-pick"></a>

## Candidate selection and hints {#candidate-selection-and-hints}

1. When you supply a ROLLUP_TABLE hint, Machbase checks the named candidate for compatibility.
2. Automatic selection finds candidates matching the aggregate column, JSON path, mode, and requested interval.
3. Machbase checks unconditional candidates first. If there are none, it also checks conditional candidates.
4. After applying the ordering and NULL preferences described below, Machbase chooses the largest eligible interval. For equal intervals, the first registered candidate wins.

A regular ROLLUP does not always take precedence over an extended one. If only conditional ROLLUPs
exist, Machbase can select filtered results automatically. Check which samples the result represents.
Use a hint if you require a particular aggregate.

Composite FIRST/LAST, supported from 8.5.13 in the 8.5 series and 8.7.3 in the 8.7 series, requires
a candidate with matching saved keys and sort directions. A time-only EXT is insufficient. For
ordinary aggregates that can use either kind, among candidates in the same WHERE predicate class,
a nullable value column favors a candidate without an ordering definition. A confirmed NOT NULL
column gives both kinds equal priority. COUNT(*) does not imply NOT NULL. Machbase then selects
the largest valid interval. Check SUM and COUNT when switching because NULL buckets can change
these results too. See [selection rules](/dbms/tables/rollup/extension-rollup/#ordered-rollup-selection).

Composite FIRST/LAST requires EXTENSION and matching keys and directions. A ROLLUP_TABLE target
that exists but is incompatible returns `ERR-02813` (`Token = ROLLUP ordering mismatch, Unit = 0`).
A missing target returns `ERR-02025`. Other ROLLUP validation errors may surface first.

```sql
SELECT /*+ ROLLUP_TABLE(ch6_query_sec) */
       rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_query WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

### Stored ROLLUP intervals and query buckets {#stored-rollup-intervals-and-query-buckets}

Current candidate-interval validation calculates SEC requests as period seconds and MIN requests as
period minutes. HOUR and DAY/WEEK/MONTH/YEAR requests are checked against period hours during
candidate selection. Selected statistics are then merged into the requested calendar/time buckets.

Do not assume a 24 HOUR ROLLUP automatically serves `rollup('day', 1, time)`. That request considers
HOUR/MIN/SEC candidates compatible with a 1-hour basis. Distinguish creation INTERVAL from result
buckets and inspect the actual execution plan.

## Aggregate functions and samples {#aggregate-functions-and-samples}

A regular numeric ROLLUP supports MIN, MAX, SUM, COUNT, AVG and SUMSQ. FIRST and LAST in a ROLLUP
query require EXTENSION. Custom results are stored in regular TAG tables. Use the sum and count
rules in [Custom reaggregation](/dbms/tables/rollup/custom-rollup/). See [JSON](/dbms/tables/rollup/json-summarized-rollup/)
for COUNT in whole-document aggregates.

<a id="query-sumsq-stddev-rollup"></a>

<a id="sumsq-variance-and-standard-deviation-ref"></a>

### SUMSQ, variance, and standard deviation {#sumsq-variance-and-standard-deviation}

ROLLUP queries do not directly support STDDEV, STDDEV_POP, VARIANCE or VAR_POP. Using these functions
in a `rollup()` query raises `ERR-02816: Only rollup column with aggregate function can be referenced in ROLLUP SELECT query.`.
You cannot combine the variances and standard deviations of separate intervals by addition. Averaging
two intervals’ standard deviations also fails to give the overall standard deviation.

ROLLUP stores SUMSQ, the sum of squared values, alongside COUNT and SUM. All three are additive,
so you can combine them into buckets larger than the storage interval and calculate variance and
standard deviation at query time. Both regular and EXTENSION ROLLUPs include SUMSQ.

| Value | Formula |
|---|---|
| Population variance | `SUMSQ/N - (SUM/N)^2` |
| Population standard deviation | Square root of population variance |
| Sample variance | `(SUMSQ - SUM^2/N) / (N-1)` |
| Sample standard deviation | Square root of sample variance |

N is `COUNT(value)`, the number of valid, non-NULL values.

Keep only supported aggregates in the ROLLUP query block, and calculate variance and standard
deviation outside the inline view. This reads COUNT, SUM, and SUMSQ once and separates derived
calculations, allowing formulas to change without changing the ROLLUP query.

```sql
SELECT bucket, n, s, sq,
       sq/n - POWER(s/n, 2)       AS var_pop,
       SQRT(sq/n - POWER(s/n, 2)) AS stddev_pop
  FROM (
      SELECT rollup('min', 1, time) AS bucket,
             COUNT(value)           AS n,
             SUM(value)             AS s,
             SUMSQ(value)           AS sq
        FROM ch6_query WHERE name = 'TEMP_01'
       GROUP BY bucket
  ) t
 ORDER BY bucket;
```

The 00:00 bucket contains 10 and 20, so n=2, s=30 and sq=500. The population variance is 25 and
the population standard deviation is 5. The 00:01 bucket has one value, so both population measures are 0.

Sample variance has `N-1` as its denominator, so first guard against single-value buckets. Make
this decision outside the inline view too. Specifying `ELSE NULL` causes `ERR-02042`, so omit `ELSE`.

```sql
SELECT bucket, n,
       CASE WHEN n > 1
            THEN (sq - POWER(s, 2)/n) / (n - 1)
            END AS var_samp
  FROM (
      SELECT rollup('min', 1, time) AS bucket,
             COUNT(value)           AS n,
             SUM(value)             AS s,
             SUMSQ(value)           AS sq
        FROM ch6_query WHERE name = 'TEMP_01'
       GROUP BY bucket
  ) t
 ORDER BY bucket;
```

The sample variance is 50 for 00:00 and NULL for the single value at 00:01. To remove single-value
intervals from the result, apply `WHERE n > 1` outside the inline view. On the original table, `VARIANCE`
and `STDDEV` return 0 for that interval. Align the display policy when combining those results
with the NULL produced here.

| Interval | Sample count | Population variance | Population standard deviation | Sample variance from the CASE expression above |
|---|---:|---:|---:|---:|
| 00:00 | 2 | 25 | 5 | 50 |
| 00:01 | 1 | 0 | 0 | NULL |

Compare the population variance and standard deviation above with `VAR_POP` and `STDDEV_POP` on
the original data. When comparing `VARIANCE` or `STDDEV`, use the same display rule for single-sample
intervals. Both formulas can lose significant digits when the mean is large and the spread is small.
For example, for values fluctuating around 100000 only in their fractional parts, `SUMSQ/N` and `(SUM/N)^2`
are nearly equal. Subtracting them loses precision. If rounding produces a tiny negative variance, `SQRT`
cannot yield a valid result. For intervals that require high precision, compare with `STDDEV` and `VAR_POP`
on the raw table to determine when the calculation is reliable.

<a id="query-week-month-year-day-timezone-origin-rollup"></a>

## Calendar units and origin {#calendar-units-and-origin}

Use the same data to check monthly results and weeks starting on Monday.

```sql
SELECT rollup('month', 1, time, '2000-01-01 00:00:00') AS bucket,
       SUM(value), COUNT(value), AVG(value)
  FROM ch6_query WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;

SELECT rollup('week', 1, time, '1970-01-05 00:00:00') AS bucket, AVG(value)
  FROM ch6_query WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

| Query unit | Interval start | Expected result |
|---|---|---|
| Month | January 1, 2026 | Sum 60, valid count 3, average 20 |
| Week | December 29, 2025 | Average 20 |

The weekly bucket starts in the preceding year because Monday is its start day. January 1, 2026
falls in the week beginning on that Monday. For months and years, the origin must resolve to the
first day of a month in the applicable time zone. The result starts at midnight on the corresponding
month boundary. An arbitrary date or time offset cannot shift a monthly business cycle’s start
time. Distinguish origins for fixed intervals such as days and weeks from calendar calculations
for months and years.

Check string interpretation together with the connection time zone. Do not assume DST automatically
matches the desired business calendar. Compare against source DATE_BIN aggregation around
boundaries. Validate equivalence to source results for origins or query boundaries that would split
stored aggregates.

## Clean up {#clean-up}

```sql
DROP ROLLUP ch6_query_sec;
DROP TABLE ch6_query;
```
