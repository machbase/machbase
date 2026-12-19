---
type: dbms
title: Filter a ROLLUP by data quality
weight: 50
toc: true
description: Compare an average of 40 that includes a low-quality reading of 90 with an average of 15 that excludes it. Select the right aggregate explicitly.
nextstep: tables/rollup/extension-rollup
aliases:
  - /dbms/tag-rollup-usage/conditional-rollup/
  - /dbms-9.0/tag-rollup-usage/conditional-rollup/
---

{{< dbms_since "v8.5.0" >}}

`TEMP_01` sent 10, 20 and 90 in the same minute. The last value has quality code 0. Averaging everything
gives **40**. Using only valid samples where `quality = 1` gives **15**.

In this exercise, leave the raw data intact and create separate ROLLUPs for all samples and for
valid samples only. When showing both results, identify the sample population in the report and
select the intended aggregate with the [ROLLUP_TABLE hint](#rollup-quality-pick).

<a id="original-85-rollup-conditional"></a>

## Filter source rows before aggregation {#filter-source-rows-before-aggregation}

Conditional ROLLUP maintains statistics for source rows meeting quality or state conditions. This
differs from removing bad samples from an already computed average. The quality column used by the
predicate is not itself retained in the aggregate result.

## 1. Set up a table and two ROLLUPs {#1-set-up-a-table-and-two-rollups}

```sql
CREATE TAG TABLE ch6_condition (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_condition_all
  ON ch6_condition(value) INTERVAL 1 MIN EXTENSION;
CREATE ROLLUP ch6_condition_good
  ON ch6_condition(value) INTERVAL 1 MIN EXTENSION WHERE quality = 1;
INSERT INTO ch6_condition VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_condition VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_condition VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_condition VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
INSERT INTO ch6_condition VALUES
    ('TEMP_01', TO_DATE('2026-01-01 00:00:50', 'YYYY-MM-DD HH24:MI:SS'), 90.0, 0);
EXEC TABLE_FLUSH(ch6_condition);
ALTER ROLLUP ch6_condition_all FORCE;
ALTER ROLLUP ch6_condition_good FORCE;
```

## 2. Compare the source predicate and ROLLUP {#2-compare-the-source-predicate-and-rollup}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket, COUNT(value), AVG(value),
       MIN(value), MAX(value), FIRST(time, value), LAST(time, value)
  FROM ch6_condition
 WHERE name = 'TEMP_01' AND quality = 1
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_condition_good) */
       rollup('min', 1, time) AS bucket, COUNT(value), AVG(value),
       MIN(value), MAX(value), FIRST(time, value), LAST(time, value)
  FROM ch6_condition WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_condition_all) */
       rollup('min', 1, time) AS bucket, COUNT(value), AVG(value),
       MIN(value), MAX(value), FIRST(time, value), LAST(time, value)
  FROM ch6_condition WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

| Bucket and set | COUNT | AVG | MIN | MAX | FIRST | LAST |
|---|---:|---:|---:|---:|---:|---:|
| 00:00, all rows | 3 | 40 | 10 | 90 | 10 | 90 |
| 00:00 quality=1 | 2 | 15 | 10 | 20 | 10 | 20 |
| 00:01, both sets | 1 | 30 | 30 | 30 | 30 | 30 |

The bad sample comes last in its interval, so LAST also differs. FIRST and LAST return just the
selected value. The result does not include the timestamp.

<a id="rollup-quality-pick"></a>

## Explicit candidate selection {#explicit-candidate-selection}

This example uses hints to fix the result sets for all samples and valid samples. Automatic
selection favors unconditional candidates, but can select filtered statistics when only conditional
candidates exist. Do not interpret this as conditional ROLLUP always being ignored or EXTENSION
always requiring a hint.

<a id="rollup-conditional-extension-tc"></a>
<a id="original-85-rollup-conditional-extension"></a>
<a id="condition-conditional-rollup"></a>

## Syntax and constraints {#syntax-and-constraints}

For a regular ROLLUP, place the filter in a WHERE clause after INTERVAL and EXTENSION. Comparisons,
BETWEEN, IN, LIKE, logical operators and supported scalar functions are allowed. Subqueries, aggregate
functions and conditions on the tag-name PRIMARY KEY are unsupported. A Custom ROLLUP uses WHERE
inside SELECT. Keep these forms separate.

## Check status and clean up {#check-status-and-clean-up}

```sql
SELECT DISTINCT ROLLUP_NAME, PREDICATE, ENABLED
  FROM V$ROLLUP WHERE ROOT_TABLE = 'CH6_CONDITION';
DROP ROLLUP ch6_condition_good;
DROP ROLLUP ch6_condition_all;
DROP TABLE ch6_condition;
```

When business quality criteria change, update both the predicate and reaggregation plan. Existing
aggregates do not automatically adopt the new predicate. See [Control](/dbms/tables/rollup/ingestion-control-rollup/)
and [Rebuild Scope](/dbms/tables/rollup/rollup-rebuild/).
