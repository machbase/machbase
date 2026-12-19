---
type: dbms
title: Query current state and missing VOLATILE values
weight: 50
toc: true
description: Distinguish a stopped device reading zero from a missing reading. Check how sorting and pagination affect row order.
nextstep: tables/volatile/index-performance
aliases:
  - /dbms/volatile-table-usage/query-analysis/
  - /dbms-9.0/volatile-table-usage/query-analysis/
---

{{< dbms_since >}}

When the dashboard shows no number, first distinguish three cases. A stopped device can report
0, a failed measurement can be NULL, and the cache itself may be empty. Each calls for a different response.

| State to display | How to check |
|---|---|
| Running | Check for `RUNNING` and 42.5 on `DEV-01` in the [key lookup](#query-volatile-primary-key) below |
| Stopped | Store the `DEV-02` state `STOPPED` separately from the numeric value 0 |
| No reading | Distinguish NULL from numbers in [Sorting missing values](#volatile-null-pages) |
| No device row | Check [restart and initial load](/dbms/tables/volatile/operations-lifecycle/) and whether the device is registered |

<a id="original-85-querying-data"></a>

## Prepare example data {#prepare-example-data}

Query VOLATILE tables with `SELECT`, as with other table types. Run the following examples in order
through the final cleanup statements.

```sql
CREATE VOLATILE TABLE ch10_query (
    device_id  VARCHAR(64) PRIMARY KEY,
    status     VARCHAR(16),
    value      DOUBLE,
    updated_at DATETIME
);

INSERT INTO ch10_query VALUES ('DEV-01', 'RUNNING', 42.5, NOW);
INSERT INTO ch10_query VALUES ('DEV-02', 'STOPPED', 0, NOW);
```

<a id="query-volatile-primary-key"></a>

## PRIMARY KEY lookups {#primary-key-lookups}

A key predicate is suitable for retrieving a single row from a current-state cache.

```sql
SELECT device_id, status, value, updated_at
FROM ch10_query
WHERE device_id = 'DEV-01';
```

<a id="query-volatile-index"></a>

## Queries with general predicates {#queries-with-general-predicates}

Consider a secondary index for repeated queries on columns other than the `PRIMARY KEY`.

```sql
CREATE INDEX ch10_query_status_idx ON ch10_query(status);

SELECT device_id, value, updated_at
FROM ch10_query
WHERE status = 'RUNNING';
```

Indexes also consume memory. Create them only on columns needed by actual queries.

<a id="query-volatile-temporary-analysis"></a>

## Query temporary aggregates {#query-temporary-aggregates}

Storing aggregates for short intervals reduces repeated calculations for dashboards and alarm evaluation.

```sql
CREATE VOLATILE TABLE ch10_query_summary (
    summary_key VARCHAR(96) PRIMARY KEY,
    sensor_id   VARCHAR(64),
    bucket_time DATETIME,
    avg_value   DOUBLE,
    max_value   DOUBLE,
    sample_cnt  LONG
);

INSERT INTO ch10_query_summary
VALUES ('TEMP-01:2026-01-01T00:00', 'TEMP-01', TO_DATE('2026-01-01 00:00:00'),
        21.5, 23.0, 60);

SELECT sensor_id, bucket_time, avg_value, max_value
FROM ch10_query_summary
WHERE sensor_id = 'TEMP-01'
ORDER BY bucket_time DESC
LIMIT 10;

DROP TABLE ch10_query_summary;
DROP TABLE ch10_query;
```

If aggregate results require long-term retention, copy them periodically to a LOG or TRANSACTION table.

<a id="query-volatile-limitations"></a>

## Query considerations {#query-considerations}

- Data is empty after a server restart. First check whether the initial load has completed.
- Define a `PRIMARY KEY` when key lookups are the primary access pattern.
- Consider secondary indexes for columns frequently used in range queries or sorting.
- Store important source data in persistent tables and use VOLATILE as a cache.

<a id="volatile-null-pages"></a>

## Page through rows with missing values {#page-through-rows-with-missing-values}

{{< dbms_since "v9.0.0" >}}

Use a VOLATILE table for recent device states that may be lost when the server restarts. Rows 3,
6 and 9 have no reading.

```sql
CREATE VOLATILE TABLE MB90_queue (
    id INTEGER PRIMARY KEY, v INTEGER, tm DATETIME
);
INSERT INTO MB90_queue VALUES (1, 1, NOW());
INSERT INTO MB90_queue VALUES (2, 2, NOW());
INSERT INTO MB90_queue VALUES (3, NULL, NOW());
INSERT INTO MB90_queue VALUES (4, 4, NOW());
INSERT INTO MB90_queue VALUES (5, 5, NOW());
INSERT INTO MB90_queue VALUES (6, NULL, NOW());
INSERT INTO MB90_queue VALUES (7, 7, NOW());
INSERT INTO MB90_queue VALUES (8, 8, NOW());
INSERT INTO MB90_queue VALUES (9, NULL, NOW());
INSERT INTO MB90_queue VALUES (10, 10, NOW());
SELECT id, v FROM MB90_queue
ORDER BY v ASC NULLS LAST, id
OFFSET 6 ROWS FETCH NEXT 3 ROWS ONLY;
SELECT id, v FROM MB90_queue
ORDER BY v DESC NULLS FIRST, id
OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;
```

The two queries use different sort keys. `OFFSET` is the number of leading rows to skip. `FETCH NEXT`
is the number of rows to read next.

| Sort order | Skipped IDs | Returned IDs | Reason |
|---|---|---|---|
| Ascending, NULLs last | 1, 2, 4, 5, 7, 8 | 10, 3, 6 | Numeric value 10 followed by NULL rows 3 and 6 |
| Descending, NULLs first | 3, 6 | 9, 10 | Row 9 is the third NULL, followed by the largest number, 10 |

With `id` as the second sort key, IDs 3, 6 and 9 have a consistent order even though all three
values are NULL. Continue on the same connection to query the ten rows inserted in the past 6 hours,
then clean up.

```sql
SELECT tm AS "time", v AS "value"
FROM MB90_queue
WHERE tm >= NOW() - INTERVAL '6 hours'
  AND tm <= NOW()
ORDER BY tm, id;
DROP TABLE MB90_queue;
```
