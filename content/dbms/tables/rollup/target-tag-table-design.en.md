---
type: dbms
title: Design ROLLUP sources and aggregation levels
weight: 20
toc: true
description: Build second, minute, and hour levels from a time-based TAG. Check sources, interval multiples, aggregation modes, and storage.
nextstep: tables/rollup/create-delete-rollup
aliases:
  - /dbms/tag-rollup-usage/target-tag-table-design/
  - /dbms-9.0/tag-rollup-usage/target-tag-table-design/
---

{{< dbms_since >}}

If you need minute-by-minute trends and hourly reports, start with the shortest interval. You can
aggregate the source by second, then combine the results into minute and hour statistics in turn.

{{< dbms-path "Aggregation source" "Time-based TAG" "ON · 1 second" "FROM · 1 minute" "FROM · 1 hour" >}}

In this example, `TEMP_01` has values 10 and 20 in the first minute and 30 in the next. Combining
them by hour gives a **sum of 60, valid count of 3 and average of 20**. A higher-level interval
must be larger than, and an exact multiple of, the lower one. Process the preceding level first,
then check the higher result.

<a id="design-rollup-on"></a>

## ON and FROM {#on-and-from}

`ON source(column)` aggregates one column of the original time-based TAG table. The `FROM rollup_name`
clause combines statistics from an existing regular or extended ROLLUP into larger intervals. A
Custom ROLLUP also uses a TAG destination. Build the next Custom stage with INTO … AS and SELECT
from that destination TAG.

## Hierarchy exercise {#hierarchy-exercise}

```sql
CREATE TAG TABLE ch6_design (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_design_sec ON ch6_design(value) INTERVAL 1 SEC;
CREATE ROLLUP ch6_design_min FROM ch6_design_sec INTERVAL 1 MIN;
CREATE ROLLUP ch6_design_hour FROM ch6_design_min INTERVAL 1 HOUR;
INSERT INTO ch6_design VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_design VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_design VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_design VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_design);
ALTER ROLLUP ch6_design_sec FORCE;
ALTER ROLLUP ch6_design_min FORCE;
ALTER ROLLUP ch6_design_hour FORCE;

SELECT name, rollup('hour', 1, time) AS bucket,
       SUM(value), COUNT(value), AVG(value)
  FROM ch6_design
 GROUP BY name, bucket ORDER BY name, bucket;
```

TEMP_01 has a sum of 60, count of 3 and average of 20. TEMP_02 has 100, 1 and 100, respectively.
Run FORCE from lower to higher levels so that each level can process the newly calculated results below it.

### Hierarchy constraints {#hierarchy-constraints}

- The upper interval must be larger than the source interval and an integer multiple of it. Equal intervals are not allowed.
- FROM cannot change a regular ROLLUP to an extended one or vice versa. Keep the EXTENSION attribute the same throughout the hierarchy.
- JSON path/full-document modes must also match the source.
- You cannot reconstruct finer observations from aggregates stored at a coarser interval than your shortest required query interval.

Each creation example below intentionally fails.

```sql
CREATE ROLLUP ch6_design_bad_same FROM ch6_design_min INTERVAL 1 MIN;
CREATE ROLLUP ch6_design_bad_divisor FROM ch6_design_min INTERVAL 90 SEC;
CREATE ROLLUP ch6_design_bad_ext FROM ch6_design_sec INTERVAL 1 MIN EXTENSION;
```

| Job to create | Expected error | How to correct it |
|---|---|---|
| `ch6_design_bad_same` | `ERR-02653` | The 1-minute interval matches the lower level’s 1 minute. Use a longer interval. |
| `ch6_design_bad_divisor` | `ERR-02655` | 90 seconds is not a multiple of 60 seconds. For example, aggregate by 2 minutes. |
| `ch6_design_bad_ext` | `ERR-02682` | You specified an extended aggregate over a regular one. For first and last values, use [EXTENSION](/dbms/tables/rollup/extension-rollup/) from the first level. |

All three statements fail, so they create no additional objects to drop. The cleanup list below
covers only successful operations.

## Choose intervals and estimate storage {#choose-intervals-and-estimate-storage}

Assuming every tag has a value in every interval, the approximate logical bucket count is `(retention period / bucket width) × tag count`.
Retaining 1-second buckets for 10,000 tags over 365 days yields about 315.4 billion buckets. Actual
stored row counts depend on partial aggregates, empty intervals and the number of columns. Measure
disk usage including compression and storage overhead.

If you query second-by-second readings only by minute, consider whether you need to store a per-second
level at all. Creation intervals use SEC, MIN or HOUR. DAY, WEEK, MONTH and YEAR are query bucket
units. A 24 HOUR storage interval may be ineligible for a daily query. Check the [candidate selection rules](/dbms/tables/rollup/query-syntax-rollup/).

A new ROLLUP initially aggregates existing data still present in its source. Check initial workload
and gaps. FORCE does not rewind processing after source corrections. Follow
[REBUILD Support Scope](/dbms/tables/rollup/rollup-rebuild/).

## Clean up {#clean-up}

```sql
DROP ROLLUP ch6_design_hour;
DROP ROLLUP ch6_design_min;
DROP ROLLUP ch6_design_sec;
DROP TABLE ch6_design;
```
