---
type: dbms
title: Verify ROLLUP results and resource use
weight: 110
toc: true
description: Compare sums, counts, and extrema with raw data, then check the report interval and aggregation lag.
nextstep: tables/rollup/patterns-scenarios
aliases:
  - /dbms/tag-rollup-usage/performance-tuning-rollup/
  - /dbms-9.0/tag-rollup-usage/performance-tuning-rollup/
---

{{< dbms_since >}}

Equal averages in raw and ROLLUP results can conceal differences in NULLs or duplicate rows. The
average alone cannot distinguish one reading of 30 from two readings of 30. For the same name and
interval, also compare sums, valid counts, minima and maxima.

In the exercise below, both minutes have a sum of 30. The first has 2 readings and an average of 15.
The next has one reading and an average of 30. If your results differ, distinguish [processing lag from a result discrepancy](#distinguish-processing-lag-from-incorrect-results-ref) first.

<a id="tuning-rollup"></a>

## Verify identical results before comparing costs {#verify-identical-results-before-comparing-costs}

ROLLUP can reduce the number of raw rows read. First compare the results for identical tags, time
ranges, NULL handling and aggregation criteria. Then compare elapsed time, CPU, I/O and memory.
Timings for small samples do not predict production performance.

## Comparison exercise {#comparison-exercise}

```sql
CREATE TAG TABLE ch6_perf (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_perf_ru ON ch6_perf(value) INTERVAL 1 MIN;
INSERT INTO ch6_perf VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_perf VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_perf VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_perf VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_perf);
ALTER ROLLUP ch6_perf_ru FORCE;

SELECT DATE_TRUNC('minute', time) AS bucket,
       SUM(value), COUNT(value), AVG(value), MIN(value), MAX(value)
  FROM ch6_perf
 WHERE name = 'TEMP_01'
   AND time >= TO_DATE('2026-01-01 00:00:00')
   AND time < TO_DATE('2026-01-01 00:02:00')
 GROUP BY bucket ORDER BY bucket;

SELECT rollup('min', 1, time) AS bucket,
       SUM(value), COUNT(value), AVG(value), MIN(value), MAX(value)
  FROM ch6_perf
 WHERE name = 'TEMP_01'
   AND time >= TO_DATE('2026-01-01 00:00:00')
   AND time < TO_DATE('2026-01-01 00:02:00')
 GROUP BY bucket ORDER BY bucket;

EXPLAIN SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_perf WHERE name = 'TEMP_01'
 GROUP BY bucket;
```

Both results show a sum of 30, count of 2, average of 15, minimum of 10 and maximum of 20 for 00:00.
For 00:01, they show a sum of 30, count of 1, average of 30, minimum of 30 and maximum of 30. The
final `EXPLAIN` checks the aggregation path. In this example, `TAG READ (MIN)` confirms the use
of statistics prepared by minute. This statement omits the time condition from the previous two
queries. For a real report, use the same names, time conditions and aggregate columns in the raw
and ROLLUP queries.

## Measure production workload {#measure-production-workload}

| Metric | Conditions to record |
|---|---|
| Ingestion throughput | Tag count, input rate, row width, and concurrent writers |
| Query latency | Tag range, buckets, concurrent queries, and cold/warm cache state |
| Aggregation lag | Gap, job state, and processing time at each level |
| Storage | Source data, aggregates, indexes, compression, and replicas |
| Change impact | Ingestion and query costs before and after changes to the WAKEUP interval and hierarchy |

Shorter WAKEUP intervals can create partial aggregates more frequently within the same bucket.
Smaller aggregation buckets increase storage and reaggregation volume. Treat the two intervals as
distinct tuning parameters. Measure concurrent ingestion and queries as well as isolated runs.

## Estimate the hierarchy size {#estimate-the-hierarchy-size}

These logical bucket counts assume one tag has data in every interval for 30 days.

| Query interval | Bucket count |
|---|---:|
| 1 second | 2,592,000 |
| 1 minute | 43,200 |
| 1 hour | 720 |
| 1 day | 30 |

Logical bucket counts can differ from physical row counts. Measure actual storage with a sample
load including partial aggregates, empty intervals, NULLs and conditional filters. The coarsest
candidate can produce unexpected results. Check the required resolution, origin and rules for choosing
a candidate.

Daily results reaggregate applicable HOUR/MIN/SEC statistics. A 24 HOUR ROLLUP is not recommended as
a substitute storage level for `rollup('day', 1, ...)`. Follow
[Query Candidate Rules](/dbms/tables/rollup/query-syntax-rollup/) and actual EXPLAIN output.

<a id="distinguish-processing-lag-from-incorrect-results-ref"></a>

## Distinguish processing lag from incorrect results {#distinguish-processing-lag-from-incorrect-results}

A value of gap=0 means processing has caught up. Historical corrections can still be missing. Before
comparing performance, check both the aggregation progress and the status of corrections, then
verify that definitions and filters match. A `rollup()` query without an applicable ROLLUP cannot
measure raw query performance.

## Clean up {#clean-up}

```sql
DROP ROLLUP ch6_perf_ru;
DROP TABLE ch6_perf;
```

Choose the next adjustment using [Control and Status](/dbms/tables/rollup/ingestion-control-rollup/),
[Hierarchy Design](/dbms/tables/rollup/target-tag-table-design/), and
[Troubleshooting](/dbms/troubleshooting/rollup/).
