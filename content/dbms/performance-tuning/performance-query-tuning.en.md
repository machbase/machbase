---
type: docs
title: '16.5 Query and Analysis Tuning'
weight: 140
toc: true
aliases:
  - /dbms/performance-tuning/query-analysis/
  - /dbms-9.0/performance-tuning/performance-query-tuning/
  - /dbms-9.0/performance-tuning/query-analysis/
---

{{< dbms_since >}}

Improve query performance by reducing rows and partitions read and sorting and aggregation
work while preserving correct results. Compare execution time and result counts before and
after changes using the same data, predicates, and concurrency.

## Key principles

1. First restrict TAG and LOG queries to the required time range.
2. Select only the needed columns and avoid unbounded `SELECT *`.
3. Consider indexes for frequent equality and range predicates and JOIN keys.
4. Use ROLLUP for repeated long-range TAG aggregates.
5. Inspect the plan with `EXPLAIN` before changing hints or configuration.
6. Record latency distributions, rows read, CPU, I/O, and concurrent query effects, not just averages.

## Reproducible example

This example creates a LOG table and index, checks the execution plan and results, then cleans up.

```sql
CREATE LOG TABLE perf_event_demo (
    device_id VARCHAR(32),
    level     VARCHAR(16),
    code      INTEGER,
    message   VARCHAR(100)
);

CREATE INDEX idx_perf_event_code
ON perf_event_demo(code) INDEX_TYPE LSM;

INSERT INTO perf_event_demo VALUES ('DEV-01', 'WARN', 1001, 'temperature high');
INSERT INTO perf_event_demo VALUES ('DEV-02', 'INFO', 1000, 'started');
EXEC TABLE_FLUSH(perf_event_demo);

EXPLAIN
SELECT device_id, level, message
FROM perf_event_demo
WHERE code = 1001
  AND _ARRIVAL_TIME >= NOW - 60000000000;

SELECT device_id, level, message
FROM perf_event_demo
WHERE code = 1001
  AND _ARRIVAL_TIME >= NOW - 60000000000;

DROP TABLE perf_event_demo;
```

Do not conclude from a small sample that an index scan is always faster. Compare before and
after index creation with production-like data distribution and predicate selectivity.

<a id="performance-tuning-select"></a>
<a id="select-join-optimizer"></a>

## SELECT and JOIN

- First reduce large source tables with time and key predicates.
- Choose consistent types and lengths that cover the full key range. Check [interpolation conditions](#interpolate-key-cost) before converting existing integer keys.
- Check whether functions around WHERE columns prevent index-range access.
- Before replacing an outer JOIN with an inner JOIN, check whether NULL-extended rows disappear.
- Specify `ORDER BY` when result order matters.
- For pagination, consider keyset pagination using business keys and timestamps instead of large OFFSETs.

Do not assume the optimizer follows table order as written in SQL. Hints that force join
order can become counterproductive as statistics and data distribution change. Verify both
the execution plan and results.

[Interpolation on TAG tables](#tag-interpolate-plan) ·
[Interpolate one sensor in a TAG table](../../time-series-sql/joins/interpolate/#tag-interpolation)

### Check the links between inner joins

For each new table, check which earlier input and key it matches. If one ID occurs twice on one side
and three times on the other, matching on ID alone produces six combinations. Include the device key
too if the relationship requires it. Check unmatched rows before moving filters in outer joins.
[Reference earlier tables in a chain of inner joins](../../reference/sql/syntax/select-syntax/#multi-inner-join)

### Key distribution and interpolation cost {#interpolate-key-cost}

Use all identifying columns as in the
[factory and device example](../../time-series-sql/joins/interpolate/#factory-device). If different
factories reuse the same device numbers, joining on the device number alone can mix their readings.

| In-memory matching | What to check |
|---|---|
| Many distinct devices | Direct integer equality can narrow the candidate set. |
| Composite integer keys | Multiple keys can be used together when all predicates are direct integer column equalities joined by `AND`. |
| One dominant key | The candidate set can remain large while repeated [UTC checks](../../time-series-sql/provenance/#interpolate-clock) decrease. |

Expressions inside `ON` and mixed floating-point or DECIMAL comparisons may use other paths. A
direct comparison of integer columns projected by
[derived inputs](../../time-series-sql/joins/interpolate/#derived-integer-key) can qualify. Direct
TAG lookup and time index replay have [separate conditions](#tag-interpolate-plan).

### When many observations share a key {#splice-cost}

For SPLICE JOIN, check row counts on both sides and per device. Two inputs of the same size can have
different comparison costs when one is concentrated on a single key and the other is spread across
many keys.

1. Match device ID types and compare columns directly with `ON a.k = b.k`. Retain every predicate
needed to identify the device.
2. [Single-key optimization](../../time-series-sql/joins/splice/#key-cost) reduces repeated
comparisons. Key grouping and chronological sorting still take memory and time.
3. Keep the same provenance and clock settings. Verify output counts and carried values, and include
or exclude fetching and display consistently when timing queries.

## Use EXPLAIN

`EXPLAIN` shows the execution plan without running the query. `EXPLAIN FULL` may execute the
query, so use it only in a controlled environment without production load.

Check these plan elements:

| Element | Question |
|------|------|
| Target tables | Are the intended tables and views selected? |
| Scan type | Does the access path match the predicates and indexes? |
| Time range | Is the TAG or LOG partition range restricted? |
| JOIN | Are unnecessary joins processing large inputs? |
| Sorting and aggregation | Are large intermediate results sorted or materialized? |

Do not hardcode internal object IDs or complete plan strings in automated checks; they can
change across versions. Check stable semantic elements such as table names, scan types, and
key predicates.

<a id="performance-cte"></a>

### Measure window processing time {#window-timing}

[Window aggregate lab](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[06-explain.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/06-explain.sql)

Extract the ZIP into an empty `/srv/dfq/window-aggregate` directory on the DB server. Adjust the
`READ` path as needed. Run `06-explain.sql` or the SQL below in a lab database where `WIN4718` is
unused. Load integers 1 through 10,000 and compare the first 5,011 rows.

```sql
CREATE LOG TABLE WIN4718 (K INTEGER, TS DATETIME);
INSERT INTO WIN4718 SELECT id, FROM_TIMESTAMP(id*1000000000)
FROM READ('/srv/dfq/window-aggregate/window.csv','format=csv','header=true','type.id=LONG');
EXEC TABLE_FLUSH(WIN4718);
EXPLAIN FULL SELECT K,LAG(K,1) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,SUM(K) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,COUNT(*) OVER() AS VAL FROM WIN4718 WHERE K<=5011;
```

Compare `ACCUM(ms)` on the `CURSOR_FETCH_WINDOW_SORT` line. This includes fetching rows in window
sort order. It measures a processing stage and differs from both isolated aggregation time and
end-to-end SQL elapsed time.

Test one window function at a time on the same input. Warm up each query once, run it at least three
times and compare medians. Use the same bound in all three statements when trying 500, 1,000, 2,000,
5,011 and 10,000 rows.

To check results, remove `EXPLAIN FULL` and append `ORDER BY K` to the SELECT. The table assumes
every integer from 1 to N appears once.

| Function | Row K | K = N = 5,011 |
|---|---|---:|
| `LAG(K, 1)` | NULL on the first row, then K − 1 | 5,010 |
| `SUM(K)` | K × (K + 1) ÷ 2 | 12,557,566 |
| `COUNT(*)` | N | 5,011 |

```sql
DROP TABLE WIN4718;
```

### Range access and prior observations in SPLICE JOIN {#splice-plan}

[Reducing repeated key comparisons](#splice-cost) and limiting the input time range are separate
optimizations. Range access can apply to two tables joined directly by one column equality when
`WHERE` identifies a finite key set with `=` or `IN` and bounds both time axes above and below.

To establish the initial state, the engine also reads every candidate at the last observation time
before the range for each key. These rows allow TIE rules to select a representative. They supply
initial state without producing separate events.

In `EXPLAIN`, `SPLICE JOIN (BOUNDED INPUT, PREDECESSOR)` indicates bounded input. Check `KEY RANGE`
and `INDEX SCAN` under the join for actual index use. `EXPLAIN FULL` executes the query. Inspect
`SM_CURSOR_READ_FETCH` for TAG and `SM_CURSOR_READ` for LOG.
[Filter placement](../../time-series-sql/joins/splice/#splice-range)

### Compare interpolation plans

Two derived-input queries may show identical `TIME JOIN`, `INLINE VIEW` and `FULL SCAN` entries in
`EXPLAIN` while candidate comparison costs differ. Plan names do not reveal the number of `ON`
evaluations.

Check input counts and key distribution. Compare exact matches and actual interpolation separately.
With identical clock settings, verify row counts and values, then repeat measurements of memory and
elapsed time including fetching all results.

### Interpolation on TAG tables {#tag-interpolate-plan}

Use `EXPLAIN FULL` in the [basic lab](../../time-series-sql/joins/interpolate/#endpoint-range) to
check time index probes on the right TAG table. Start small because this executes the query.

| Plan entry | Meaning |
|---|---|
| `PROBES` | Number of index probes |
| `RHS_ROWS` | Right-side rows read during probes |
| `RANGE` | First three probe ranges, in nanoseconds since the epoch |
| `OMITTED_RANGES` | Number of ranges omitted from the display |
| `STMT_PEAK_BYTES_AT_PROBE` | Peak statement memory in bytes up to the probe |

[TAG interpolation lab](/assets/dbms-9.0/time-series-sql/tag-interpolate/samples.zip) ·
[08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql)

Extract the ZIP into an empty `/srv/dfq/tag-interpolate` on the DB server. Run `08-performance.sql`
in a dedicated lab database. The 20,000 rows alternate between A and B every second. A has 10,000
readings at odd seconds. The reference time is 10,000 seconds after the epoch.

| Condition | RHS_ROWS | LAT |
|---|---:|---:|
| `NEAREST … TOLERANCE 30s` | 30 | 9999 |
| `INTERPOLATE … MAX GAP 30s` | 30 | 10000 |
| `INTERPOLATE … MAX GAP 5s` | 6 | 10000 |

In this dataset, three A readings lie within five seconds on each side. Both interpolations use the
values at 9,999 and 10,001 seconds. The observed row counts apply to this data and plan.

For `ERR-00132`, check the number of reference rows, the equality keys and time index access. A
missing observation on one side can extend the search. Before changing `MAX_QPX_MEM`, review
[filters that preserve both observations](../../time-series-sql/joins/interpolate/#prefilter).

## CTE

CTEs improve readability but do not automatically improve performance. Inspect the plan for
repeated CTE evaluation, filter pushdown into the CTE, and large intermediate results. DBMS 9.0 Standard Edition supports nonrecursive CTEs and WITH RECURSIVE.

For syntax and examples, see [CTE](/dbms/reference/sql/syntax/cte-syntax/).

<a id="performance-operators-tuning"></a>

## Search operators

| Predicate | Check |
|------|------|
| Equality and range comparisons | Column type and index type compatibility |
| `LIKE 'prefix%'` | Prefix search support and string index usage |
| Leading wildcard | Whether a full scan is affordable |
| `SEARCH` and `ESEARCH` | KEYWORD index and syntax compatibility |
| `REGEXP` | Whether time and other indexed predicates first reduce candidate rows |
| JSON path | Supported table types and JSON indexes |
| IP range | IPV4/IPV6 types and index support |

For exact predicate semantics and index requirements, see
[SEARCH, ESEARCH, and REGEXP](/dbms/reference/sql/syntax/search-esearch-regexp-syntax/) and
[JSON Operators](/dbms/reference/sql/functions/operators-json/).

<a id="performance-window-functions-considerations-pivot"></a>

<a id="window-function과-pivot"></a>

## Window functions and PIVOT

Large window partitions or wide ordering keys can increase sorting and memory costs. First
reduce input with time and business-key predicates, and check for duplicate window calculations.
For PIVOT, limit output categories and define how unexpected categories are handled.

For syntax, see [Window Functions](/dbms/reference/sql/syntax/window-function-over-syntax/)
and [PIVOT](/dbms/reference/sql/syntax/pivot-syntax/).

### Choose a frame for the required result {#window-frame-cost}

Machbase 9.0 Standard Edition reuses a single `COUNT(*)` or `COUNT(expr)` result for a full
partition. To display totals, omit the window ordering and sort the output with a final `ORDER BY`.

A numeric `SUM` from the first row through the current row adds only new values. Moving sums scan
the frame for each output row, so choose the width the calculation requires.

| Frame | Maximum rows including the current row |
|---|---:|
| `ROWS CURRENT ROW` | 1 |
| `ROWS 9 PRECEDING` | 10 |
| `ROWS 99 PRECEDING` | 100 |
| `ROWS 999 PRECEDING` | 1,000 |

A `WHERE` filter can change both counts and sums. Check
[which rows contribute](../../time-series-sql/rows/#filter-scope) before filtering. Storing and
sorting rows still requires memory.

[Total counts and running sums](../../reference/sql/syntax/window-function-over-syntax/#window-aggregate)
· [Measure window processing time](#window-timing)

### Repeated window calls {#window-reuse}

Machbase 9.0 Standard Edition can reuse a preceding result for consecutive identical simple `LAG` or
`LEAD` calls in regular SELECT expressions. The input column, integer literal offset, partition
keys, sort keys, directions and NULL ordering must all match.

Do not assume the same reuse for complex arguments, dynamic offsets, intervening windows, ROWS or
provenance tracking. In the
[change and magnitude example](../../reference/sql/syntax/window-function-over-syntax/#window-expressions),
compare values and NULL positions in both queries before checking
[window processing time](#window-timing).

### Memory use of long TEXT partition keys {#text-window-memory}

Long TEXT keys are stored for each row, even when repeated. Many rows or long keys can exceed
`MAX_QPX_MEM` even with few partitions.

For example, 2,048 rows with 40,001-byte keys hold about 78.1 MiB of key data, even when only two
topics alternate. Sorting and processing results need additional memory.

1. Select the time range and devices, including any earlier rows needed for comparison.
2. For frequently repeated long topics, use a numeric ID with a one-to-one mapping. Truncating to a
prefix can combine partitions.
3. Compare row counts, preceding values, elapsed time and server memory use on the same data before
and after the change.

[Partition by a TEXT value](../../reference/sql/syntax/window-function-over-syntax/#text-partition)

## Before-and-after checklist

- Are result row counts and NULL distributions unchanged?
- Are the time range and time zone the same?
- Have cold and warm caches been measured separately?
- Have you compared concurrent queries as well as individual executions?
- Are there adverse effects on ingestion throughput or memory usage?
- Have you recorded rollback DDL, configuration values, and baseline measurements?

<a id="관련-sql-정본"></a>

## Related SQL documentation

| Topic | Details |
|---|---|
| SELECT and time predicates | [SELECT Syntax](/dbms/reference/sql/syntax/select-syntax/) |
| VIEW, CTE, and set operations | [SQL Syntax Reference](/dbms/reference/sql/syntax/) |
| Hints | [SELECT Hints](/dbms/reference/sql/syntax/select-hint-syntax/) |
| Functions and aggregates | [Function Reference](/dbms/reference/sql/functions/) |

## TRANSACTION Index Order and LIMIT

In Linux Standard Edition, when the equality predicates and the sort key of a single TRANSACTION
table match the order of a composite B-tree index, the rows can be read in index order. Once the rows
passing the final predicate reach the LIMIT, reading ends, which avoids a full sort and unnecessary
candidate reads.

Run the following example in a dedicated exercise database. If an object of the same name exists,
rename it first.

```sql
CREATE TRANSACTION TABLE SORT_SAMPLE(
 ID VARCHAR(40) PRIMARY KEY,KIND VARCHAR(16),WS VARCHAR(40),BODY TEXT
);
CREATE INDEX I_SORT_SAMPLE ON SORT_SAMPLE(KIND,WS,ID) INDEX_TYPE BTREE;
INSERT INTO SORT_SAMPLE VALUES('0003','job','w1','세 번째');
INSERT INTO SORT_SAMPLE VALUES('0001','job','w1','첫 번째');
INSERT INTO SORT_SAMPLE VALUES('0002','job','w1','두 번째');
EXPLAIN SELECT ID,LENGTH(BODY) FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' AND ID>'0002' ORDER BY ID LIMIT 2;
```

The first query returns 0001 and 0002, and the query after the last key returns 0003. The index puts
the equality columns KIND and WS first and the sort key ID after them. Once you have checked the
final result, clean up only the table you created, with `DROP TABLE SORT_SAMPLE`.

### Applicable Conditions and the Execution Plan

- The targets are a single table's direct signed-integer and VARCHAR sort keys with an ASC or DESC in the same direction.
- JOINs, aggregates, windows, ROWNUM/SERIESNUM, subqueries, sort expressions, and mixed sort directions use the existing path.
- Distinguish LENGTH, CAST, and constants in the SELECT list from expressions applied to the sort key itself.
- Check the execution plan's `ORDERED INDEX`, its direction and keys, `FILTER=QP_FINAL`, and
  `EARLY_STOP=QP_LIMIT`. When rows are dropped by a residual predicate, more candidates are read than
  are returned.

A deep OFFSET still has to pass through the preceding rows. An OFFSET of 4000 with a LIMIT of 200 has
to pass 4,200 rows, for example, so for a continuing listing query a predicate on the key after the
last one can be preferable.
The example uses a unique ID. When paginating by a non-unique sort key, sort by a unique key as well
and write a predicate matching the previous page's last key combination, to prevent omissions and
duplicates.

VARCHAR sort auxiliary information increases the index space and the write and build costs. Compare
the actual query's results, its plan, and the time to a full fetch together. Do not read this
optimization as a vector ANN search.

## The Execution Plan of a Recursive CTE

{{< dbms_since "v9.0.0" >}}

`EXPLAIN` is a plan made before execution, while `EXPLAIN FULL` actually runs the query.
On a large relationship graph, FULL needs the same resources as the query itself.

| Display | Meaning |
|---|---|
| RECURSIVE CTE WORK | The immediately preceding working set the recursive term reads |
| RECURSIVE CTE RESULT | The accumulated result the consumer reads |
| ITERATIONS / ROWS / DUPLICATES | The post-execution iteration, row, and duplicate statistics |

Do not read a 0 in a pre-execution plan as an estimated row count. A DUPLICATES=0 under UNION ALL
does not mean there are no duplicates; it means accumulated deduplication is not counted. The same
recursive producer shares its accumulated result, but that does not guarantee that ordinary
nonrecursive CTEs are computed only once too.

In [operating recursive queries and their execution plans](/dbms/ai-search-graphrag/operations/),
check the depth, path width, read consistency, and memory constraints together.

### Read TAG data for a hierarchy

For dashboards, bind the root and time range. Carry only the columns needed for traversal.
If paths share sensors, use `IN` to count each reading once or `JOIN` for per-path results.
Store sensor names with consistent case and formatting for direct comparisons. Restrict the measurement time range.

A `VOLATILE FULL SCAN` may read only sensor metadata. Check name and time conditions in
`KEY RANGE` under `KEYVALUE INDEX SCAN` for the measurement scan. Recursive results stay in memory.
Guard against cycles and limit depth. Exceeding `MAX_QPX_MEM` or `QUERY_TIMEOUT`, or cancelling
the query, ends execution with an error.

[Building sensor tutorial](../../tag-table-usage/patterns-scenarios/#building-sensors)

## The Cost of a DFQ File Query

{{< dbms_since "v9.0.0" >}}

READ measures separately the cost of inference at prepare, of opening and decoding the source, and of
SQL analysis and the full fetch.
Even with a small LIMIT, the cost of full schema inference or of a TEXT sort can remain. Depending on
the memory budget, the supported sorts and aggregates use temporary disk, and not every decoder has
the same spill policy.
EXPLAIN FULL actually runs the query. See [DFQ operations](/dbms/dfq/operations/).

### Counting MCAP messages

- For a total count, use [COUNT(*) alone](../../dfq/formats/mcap/#count-messages). Machbase can avoid converting unused ROS 2 `uint8[]` values to TEXT.
- `COUNT(data)` skips NULLs. `decode=none` disables body decoding. Compare performance using the same counting rules and [error checks](../../dfq/troubleshooting/#mcap-decode-errors).
- Repeat the same query on the same file and compare median times. Run [EXPLAIN FULL](../../dfq/operations/#source-bytes) separately. Result construction can change elapsed time even when input bytes stay the same.

## Page boundaries

{{< dbms_since "v9.0.0" >}}

OFFSET skips rows and FETCH limits the returned count. Add a unique sort key if timestamps repeat.

[SELECT](../../reference/sql/syntax/select-syntax/)
