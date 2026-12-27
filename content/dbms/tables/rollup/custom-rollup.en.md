---
type: dbms
title: Reaggregate Custom ROLLUP results
weight: 60
toc: true
description: Use valid counts to compute the mean from partial aggregates in a TAG table. Combine one-minute OHLCV into ten-minute intervals.
nextstep: tables/rollup/ingestion-control-rollup
aliases:
  - /dbms/tag-rollup-usage/custom-rollup/
  - /dbms-9.0/tag-rollup-usage/custom-rollup/
---

{{< dbms_since "v8.5.0" >}}

<span class="badge-since">Standard Edition only</span>

Two rows arrive first, then nine more within the same minute. One row in the second group contains
NULL. The average of the two group averages, 10 and 20, is 15. The average of all ten valid values is **18**.

| Input batch | All rows | Valid values | Sum | Average |
|---|---:|---:|---:|---:|
| Two values of 10 | 2 | 2 | 20 | 10 |
| Eight values of 20 and one NULL | 9 | 8 | 160 | 20 |
| The entire minute | 11 | 10 | 180 | 18 |

In the [sum and valid count exercise](#example-with-sums-and-counts-of-valid-values-ref), store the count used as the denominator in
a separate column. For order-sensitive statistics such as opening and closing prices, see [Reaggregate while preserving composite keys](#composite-key-ohlc).

<a id="original-85-rollup-custom"></a>
<a id="custom-rollup"></a>

## Custom and regular ROLLUPs {#custom-and-regular-rollups}

A Custom ROLLUP appends incremental SELECT aggregates to a TAG table you create first. For a regular
ROLLUP, `rollup()` reads internal statistics. With a Custom ROLLUP, query the destination TAG table
directly and combine the partial aggregates. Cluster Edition cannot create a Custom ROLLUP.

```text
CREATE ROLLUP [IF NOT EXISTS] name
  INTO (destination_tag)
  AS (SELECT ... FROM source_tag [WHERE ...] GROUP BY ...)
  INTERVAL n (SEC|MIN|HOUR)
  [WAKEUP INTERVAL m (SEC|MIN|HOUR)];
```

Use one time-based TAG table as the source. JOIN and FROM subqueries are unsupported. Create the
destination TAG in advance with columns compatible with the SELECT order and types. You may put
WHERE inside SELECT, but direct BASETIME predicates are unsupported. An external WHERE after INTERVAL
is reserved for a regular ROLLUP.

Match the creation interval to the time bucket calculated by SELECT. The job processes only new
input, so one bucket can contain multiple result rows. The row count does not tell you the bucket count.

With `CREATE ROLLUP ... INTO` and `EXEC ROLLUP_REBUILD`, if aggregation succeeds but the value exceeds the destination integer range, only that value is stored as NULL.
Check the server trace for `out-of-range integer value(s) are stored as NULL` and the count. This fallback does not apply to a `NOT NULL` target or an error in the expression itself.

<a id="example-with-sums-and-counts-of-valid-values-ref"></a>

## Example with sums and counts of valid values {#example-with-sums-and-counts-of-valid-values}

```sql
CREATE TAG TABLE ch6_custom_src (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
CREATE TAG TABLE ch6_custom_dst (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME,
    sum_value DOUBLE, valid_count LONG, total_count LONG
);
CREATE ROLLUP ch6_custom_ru INTO (ch6_custom_dst)
AS (
    SELECT name, DATE_TRUNC('minute', time) AS time,
           SUM(value), COUNT(value), COUNT(*)
      FROM ch6_custom_src
     GROUP BY name, time
) INTERVAL 1 MIN;
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:05', 'YYYY-MM-DD HH24:MI:SS'), 10);
EXEC TABLE_FLUSH(ch6_custom_src);
ALTER ROLLUP ch6_custom_ru FORCE;
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:10', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:15', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:20', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:25', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:35', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:40', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:45', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:55', 'YYYY-MM-DD HH24:MI:SS'), NULL);
EXEC TABLE_FLUSH(ch6_custom_src);
ALTER ROLLUP ch6_custom_ru FORCE;

SELECT name, DATE_TRUNC('minute', time) AS bucket,
       SUM(value), COUNT(value), COUNT(*), AVG(value)
  FROM ch6_custom_src
 GROUP BY name, bucket ORDER BY name, bucket;

SELECT name, time, SUM(sum_value) AS sum_value,
       SUM(valid_count) AS valid_count, SUM(total_count) AS total_count,
       CASE WHEN SUM(valid_count) = 0 THEN NULL
            ELSE SUM(sum_value) / SUM(valid_count) END AS avg_value
  FROM ch6_custom_dst
 GROUP BY name, time ORDER BY name, time;
```

The bucket has a sum of 180, 10 valid values, 11 total rows and an average of 18. Simply averaging
the partial averages of 10 and 20 gives 15. Use COUNT(value) to exclude NULLs from the denominator
and store COUNT(*) separately for the row count including NULLs. For buckets containing only NULLs,
define a result that avoids division by zero.

### Sample ratio and time-based availability {#sample-ratio-and-time-based-availability}

Dividing the matching sample count by the total sample count gives a sample ratio. To interpret
it as availability over time, also account for sampling intervals, missing data and how long each
state lasts. Sum the partial numerators and denominators separately before dividing. Averaging
the partial ratios can distort the result.

## OHLCV and a Custom hierarchy from 1 to 10 minutes {#ohlcv-and-a-custom-hierarchy-from-1-to-10-minutes}

This example uses separate objects. Store the first and last source observation timestamps to support
FIRST/LAST reaggregation.

```sql
CREATE TAG TABLE ch6_ticks (
    code VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME,
    price DOUBLE, volume DOUBLE
);
CREATE TAG TABLE ch6_candle_min (
    code VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME,
    open_price DOUBLE, high_price DOUBLE, low_price DOUBLE, close_price DOUBLE,
    volume DOUBLE, cnt LONG, firsttime DATETIME, lasttime DATETIME
);
CREATE TAG TABLE ch6_candle_10m (
    code VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME,
    open_price DOUBLE, high_price DOUBLE, low_price DOUBLE, close_price DOUBLE,
    volume DOUBLE, cnt LONG, firsttime DATETIME, lasttime DATETIME
);
CREATE ROLLUP ch6_candle_ru_min INTO (ch6_candle_min)
AS (
    SELECT code, DATE_TRUNC('minute', time) AS time,
           FIRST(time, price), MAX(price), MIN(price), LAST(time, price),
           SUM(volume), COUNT(*), MIN(time), MAX(time)
      FROM ch6_ticks
     GROUP BY code, time
) INTERVAL 1 MIN;

CREATE ROLLUP ch6_candle_ru_10m INTO (ch6_candle_10m)
AS (
    SELECT code, DATE_BIN('min', 10, time, TO_DATE('2000-01-01 00:00:00')) AS time,
           FIRST(firsttime, open_price), MAX(high_price),
           MIN(low_price), LAST(lasttime, close_price),
           SUM(volume), SUM(cnt), MIN(firsttime), MAX(lasttime)
      FROM ch6_candle_min
     GROUP BY code, time
) INTERVAL 10 MIN;

INSERT INTO ch6_ticks VALUES ('AAPL', TO_DATE('2026-01-01 09:00:00'), 100, 2);
INSERT INTO ch6_ticks VALUES ('AAPL', TO_DATE('2026-01-01 09:00:30'), 105, 3);
INSERT INTO ch6_ticks VALUES ('AAPL', TO_DATE('2026-01-01 09:01:00'), 103, 1);
INSERT INTO ch6_ticks VALUES ('AAPL', TO_DATE('2026-01-01 09:01:30'), 99, 4);
EXEC TABLE_FLUSH(ch6_ticks);
ALTER ROLLUP ch6_candle_ru_min FORCE;
EXEC TABLE_FLUSH(ch6_candle_min);
ALTER ROLLUP ch6_candle_ru_10m FORCE;

SELECT code, time,
       FIRST(firsttime, open_price), MAX(high_price),
       MIN(low_price), LAST(lasttime, close_price), SUM(volume), SUM(cnt)
  FROM ch6_candle_10m
 GROUP BY code, time ORDER BY code, time;
```

The 09:00 10-minute bucket has Open=100, High=105, Low=99, Close=99, volume=10, and cnt=4. NULL
prices or volumes require separate rules and tests for choosing row timestamps and values. If
multiple trades share a timestamp but have business ordering, design an additional identifier.

This 10-minute Custom example demonstrates creation and querying. Do not assume its interval is
supported by current Custom time-range REBUILD processing. Check
[REBUILD Limitations](/dbms/tables/rollup/rollup-rebuild/).

## Status and cleanup {#status-and-cleanup}

Jobs start automatically after creation, so do not immediately repeat START. Call STOP/START and
FORCE according to job state. Dropping a target TAG is blocked while its job exists.

```sql
SELECT DISTINCT ROLLUP_NAME, ROLLUP_TABLE, ROOT_TABLE, EXT_TYPE,
       INTERVAL_TIME, WAKEUP_INTERVAL
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CUSTOM_RU';

DROP ROLLUP ch6_candle_ru_10m;
DROP ROLLUP ch6_candle_ru_min;
DROP TABLE ch6_candle_10m;
DROP TABLE ch6_candle_min;
DROP TABLE ch6_ticks;
DROP ROLLUP ch6_custom_ru;
DROP TABLE ch6_custom_dst;
DROP TABLE ch6_custom_src;
```

EXT_TYPE=2 indicates a Custom ROLLUP. PREDICATE holds the SELECT body. Remove only the objects
from the exercises you ran. For source correction, retries and completion checks when reaggregating
at higher levels, follow [Control and status](/dbms/tables/rollup/ingestion-control-rollup/)
and the REBUILD procedure.

<a id="composite-key-ohlc"></a>

## OHLC reaggregation with preserved composite keys {#ohlc-reaggregation-with-preserved-composite-keys}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} Composite FIRST/LAST and ordered EXTENSION ROLLUP are supported from 8.5.13 in the 8.5 series and 8.7.3 in the 8.7 series. Check the edition limits below.

Custom creation in this example is Standard-only. Reaggregating summary rows already stored
in an ordinary TAG is a separate SELECT operation and is also supported in Cluster.
Use the same source timestamp and secondary-key columns when merging those rows.

Standard Custom ROLLUP supports composite FIRST/LAST in its SELECT.
Do not append EXTENSION ORDER BY to a Custom definition. Store the selected price and its original
timestamp and DOUBLE key together to preserve ordering when merging partial results.
The following example uses separate objects.

### Source and destination schemas {#source-and-destination-schemas}

```sql
CREATE TAG TABLE custom_ticks (
    code  VARCHAR(16) PRIMARY KEY,
    time  DATETIME BASETIME,
    price INTEGER,
    gvol  DOUBLE
);

CREATE TAG TABLE custom_ticks_1s (
    code        VARCHAR(16) PRIMARY KEY,
    time        DATETIME BASETIME,
    open_price  INTEGER,
    open_time   DATETIME,
    open_gvol   DOUBLE,
    close_price INTEGER,
    close_time  DATETIME,
    close_gvol  DOUBLE,
    high_price  INTEGER,
    low_price   INTEGER
);
```

### Define a one-second summary {#define-a-one-second-summary}

Match the output column order to the destination schema. In this example, use STOP before ingestion
to pause automatic aggregation. Then use FORCE to process the input.

```sql
CREATE ROLLUP custom_ticks_rollup_1s
INTO (custom_ticks_1s) AS (
    SELECT code,
           DATE_TRUNC('second', time) AS time,
           FIRST((time, gvol), price) AS open_price,
           FIRST((time, gvol), time)  AS open_time,
           FIRST((time, gvol), gvol)  AS open_gvol,
           LAST((time, gvol), price)  AS close_price,
           LAST((time, gvol), time)   AS close_time,
           LAST((time, gvol), gvol)   AS close_gvol,
           MAX(price) AS high_price,
           MIN(price) AS low_price
      FROM custom_ticks
     GROUP BY code, time
) INTERVAL 1 SEC;

STOP ROLLUP custom_ticks_rollup_1s;
```

### Ingestion and aggregation {#ingestion-and-aggregation}

At each timestamp, insert 3 rows. The business key gvol is an ordinary DOUBLE. Its values at 09:01:29.999
and 09:01:30 test that time takes precedence at a boundary. The example does not assume production
values increase monotonically.

```sql
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:00', 201, 2.5);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:00', 200, 1.25);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:00', 202, 3.75);

INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:50', 205, 5.5);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:50', 198, 4.25);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:50', 206, 6.75);

INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:29.999', 204, 0.25);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:30', 203, 999.5);

EXEC TABLE_FLUSH(custom_ticks);
EXEC ROLLUP_FORCE(custom_ticks_rollup_1s);
```

### Stored original keys {#stored-original-keys}

```sql
SELECT code, time, open_price, open_time, open_gvol,
       close_price, close_time, close_gvol, high_price, low_price
  FROM custom_ticks_1s
 ORDER BY code, time, open_time, close_time;
```

In the destination, time is the 1-second bucket timestamp. The open_time and close_time values
are the selected source timestamps. For a source time of 09:01:29.999, the bucket time is 09:01:29
and the candidate retains 09:01:29.999. A bucket can have multiple partial results, so counting
rows does not count buckets.

### Combine results in 30-second intervals {#combine-results-in-30-second-intervals}

Use destination time to calculate buckets and (open_time, open_gvol) and
(close_time, close_gvol) to select candidates. These ordinary DATETIME keys need not be BASETIME.

```sql
SELECT code,
       DATE_BIN('sec', 30, time) AS bucket,
       FIRST((open_time, open_gvol), open_price) AS open_price,
       LAST((close_time, close_gvol), close_price) AS close_price,
       MAX(high_price) AS high_price,
       MIN(low_price) AS low_price
  FROM custom_ticks_1s
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

| code | bucket | open_price | close_price | high_price | low_price |
|---|---|---:|---:|---:|---:|
| AAPL | 2026-10-19 09:01:00 | 200 | 204 | 204 | 200 |
| AAPL | 2026-10-19 09:01:30 | 203 | 206 | 206 | 198 |

### Comparison with source aggregation {#comparison-with-source-aggregation}

```sql
SELECT code,
       DATE_BIN('sec', 30, time) AS bucket,
       FIRST((time, gvol), price) AS open_price,
       LAST((time, gvol), price) AS close_price,
       MAX(price) AS high_price,
       MIN(price) AS low_price
  FROM custom_ticks
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

```sql
SELECT FIRST((time, gvol), price) AS open_price,
       LAST((time, gvol), price) AS close_price
  FROM custom_ticks;
```

Direct aggregation of the source and reaggregation of the stored results should agree. For the
entire minute, open is 200 and close is 206.

### Keys for further aggregation {#keys-for-further-aggregation}

When storing results for another aggregation level, carry the selected original keys using the
same FIRST/LAST criteria.

```sql
SELECT code,
       DATE_BIN('sec', 30, time) AS bucket,
       FIRST((open_time, open_gvol), open_price) AS open_price,
       FIRST((open_time, open_gvol), open_time) AS open_time,
       FIRST((open_time, open_gvol), open_gvol) AS open_gvol,
       LAST((close_time, close_gvol), close_price) AS close_price,
       LAST((close_time, close_gvol), close_time) AS close_time,
       LAST((close_time, close_gvol), close_gvol) AS close_gvol,
       MAX(high_price) AS high_price,
       MIN(low_price) AS low_price
  FROM custom_ticks_1s
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

Using only the bucket time in FIRST(time, open_price) can lose the original order across partial
summaries. The database does not automatically convert summaries based on concatenated strings
to numeric-key summaries. Validate with a new destination table and job. Before migrating historical
ranges, check how much raw data remains and whether it can be reaggregated. Creating a Custom ROLLUP
in Cluster Edition still fails with ERR-02837.

### Delete example objects {#delete-example-objects}

Use START ROLLUP custom_ticks_rollup_1s to resume automatic processing. Delete example objects
in the following order.

```sql
DROP ROLLUP custom_ticks_rollup_1s;
DROP TABLE custom_ticks_1s;
DROP TABLE custom_ticks;
```
