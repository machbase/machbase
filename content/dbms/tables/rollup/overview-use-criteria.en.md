---
type: dbms
title: Compare your first ROLLUP with raw data
weight: 10
toc: true
description: Group temperature readings by minute and check that both DATE_TRUNC on the source and ROLLUP return 15 and 30.
nextstep: tables/rollup/target-tag-table-design
aliases:
  - /dbms/tag-rollup-usage/overview-use-criteria/
  - /dbms-9.0/tag-rollup-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

Sensor `TEMP_01` reports twice during 00:00 and once during 00:01. The first 1-minute average is
(10 + 20) ÷ 2 = **15**. The next is **30**. Filter on the sensor name to keep another sensor’s
value of 100 at the same time out of the result.

In the [exercise below](#first-rollup), aggregate the original data with `DATE_TRUNC` and read
the stored statistics with `rollup()`. ROLLUP retains only the statistics you chose in advance.
Keep the source TAG data for as long as you need individual readings.

<a id="original-85-rollup-tables"></a>
<a id="rollup"></a>

## When to use this table {#when-to-use-this-table}

| Requirement | Approach to consider |
|---|---|
| Repeated interval statistics on one numeric column | Regular ROLLUP |
| Aggregate only samples meeting quality conditions | Conditional ROLLUP |
| First and last values within an interval | EXTENSION ROLLUP |
| Store multiple aggregate expressions in a separate TAG | Custom ROLLUP (Standard Edition only) |
| Aggregate numeric values in JSON paths or documents | JSON path or full-document ROLLUP |
| Distance-axis TAG | Use [distance interval aggregation](/dbms/tables/tag/query-analysis/#tag-query-distance). ROLLUP is unsupported. |

SUMMARIZED is not required when explicitly creating a ROLLUP on an ordinary numeric column. WITH
ROLLUP automatic creation and full-document JSON aggregation have separate SUMMARIZED requirements.
See [Creation Syntax](/dbms/tables/rollup/create-delete-rollup/).

<a id="first-rollup"></a>

## Basic exercise {#basic-exercise}

### 1. Create and insert {#1-create-and-insert}

```sql
CREATE TAG TABLE ch6_basic (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_basic_ru ON ch6_basic(value) INTERVAL 1 MIN;
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_basic VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
```

### 2. Check how much aggregation has completed {#2-check-how-much-aggregation-has-completed}

```sql
EXEC TABLE_FLUSH(ch6_basic);
ALTER ROLLUP ch6_basic_ru FORCE;
```

In machsql, use the command below to check how far aggregation lags. In an SDK, skip this command
and query [V$ROLLUP](/dbms/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup).

```text
SHOW ROLLUPGAP;
```

`TABLE_FLUSH` processes the storage buffer. `FORCE` brings the specified ROLLUP up to its current
processing boundary. With ongoing ingestion, this does not cover rows that arrive later.

### 3. Compare with source data {#3-compare-with-source-data}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket,
       COUNT(value), MIN(value), MAX(value), AVG(value)
  FROM ch6_basic
 WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;

SELECT rollup('min', 1, time) AS bucket,
       COUNT(value), MIN(value), MAX(value), AVG(value)
  FROM ch6_basic
 WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

| Bucket | COUNT(value) | MIN | MAX | AVG |
|---|---:|---:|---:|---:|
| 2026-01-01 00:00:00 | 2 | 10 | 20 | 15 |
| 2026-01-01 00:01:00 | 1 | 30 | 30 | 30 |

Both queries should return the same result. Even after you create a ROLLUP, `DATE_TRUNC` requests
aggregation of the raw data. Specify `rollup()` to read the stored statistics.

### 4. Clean up {#4-clean-up}

```sql
DROP ROLLUP ch6_basic_ru;
DROP TABLE ch6_basic;
```

## Before adoption {#before-adoption}

Determine the typical tag count, ingestion volume, query frequency and acceptable aggregation lag.
Choose the finest required interval and source retention period first, then see [Hierarchy design](/dbms/tables/rollup/target-tag-table-design/).
Measure long-range queries with data representative of production. This small sample cannot predict
production timings.
