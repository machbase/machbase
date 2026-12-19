---
type: dbms
title: "Query plans and time-series analysis costs"
weight: 50
toc: true
description: "Changing a predicate can affect both the rows read and the results. Choose an example to compare plans and results together."
aliases:
  - /dbms/performance-tuning/performance-query-tuning/
  - /dbms/performance-tuning/query-analysis/
  - /dbms-9.0/performance-tuning/performance-query-tuning/
  - /dbms-9.0/performance-tuning/query-analysis/
---

{{< dbms_since >}}

{{< sql_syntax name="explain" >}}

| What are you investigating? | Where to start |
|---|---|
| A query for a single error code is slow | [LOG index example](#reproducible-example), [Reading EXPLAIN output](#use-explain) |
| The row count changes after a join | [INNER JOIN keys](#join-conditions-for-multiple-inner-joins), [Previous observations in SPLICE](#splice-plan) |
| Interpolation reads many rows for a few target points | [Composite integer keys](#interpolate-key-cost), [TAG time index](#tag-interpolate-plan) |
| Window function sorting or memory use | [Aggregate frames](#window-frame-cost), [Long TEXT keys](#text-window-memory) |
| Later pages take longer to fetch | [Index order and LIMIT](#transaction-index-order-and-limit) |
| Traversing a hierarchy to find child equipment | [Combining a recursive CTE with TAG data](#the-execution-plan-of-a-recursive-cte) |
| Reading a small part of a file takes too long | [Opening, converting and querying files](#the-cost-of-a-dfq-file-query) |

Before changing a termination condition or time filter, record the devices, time range, input row count and expected results. Compare elapsed time and result counts before and after the change using the same data, conditions and level of concurrency.

## Key principles {#key-principles}

1. First restrict TAG and LOG queries to the required time range.
2. Select only the needed columns and avoid unbounded `SELECT *`.
3. Consider indexes for frequent equality and range predicates and JOIN keys.
4. Use ROLLUP for repeated long-range TAG aggregates.
5. Inspect the plan with `EXPLAIN` before changing hints or configuration.
6. Record latency distributions, rows read, CPU, I/O, and concurrent query effects, not just averages.

## Reproducible example {#reproducible-example}

Find the devices that reported error code 1001 in the last minute. This example creates and drops a table and an index. Run it in a dedicated practice database where the names are available. The time filter uses `_ARRIVAL_TIME`, the arrival time recorded by the server.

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

Query immediately after inserting both rows. If both are still within the time range, the query returns one row with `DEV-01`, `WARN` and `temperature high`. It excludes `DEV-02` because its error code is 1000. If you wait more than a minute between steps, neither row may qualify. Run the final DROP only on the table you created for this exercise.

Do not conclude from a small sample that an index scan is always faster. Compare before and after index creation with production-like data distribution and predicate selectivity.

<a id="performance-tuning-select"></a>
<a id="select-join-optimizer"></a>

## SELECT and JOIN {#select-and-join}

- First reduce large source tables with time and key predicates.
- Choose consistent types and lengths that cover the full key range. Check [interpolation conditions](#interpolate-key-cost) before converting existing integer keys.
- Check whether functions around WHERE columns prevent index-range access.
- Before replacing an OUTER JOIN with an INNER JOIN, check which devices will disappear from the results because they have no matching rows.
- Specify `ORDER BY` when result order matters.
- For pagination, consider keyset pagination using business keys and timestamps instead of large OFFSETs.

Do not assume the optimizer follows table order as written in SQL. Hints that force join order can become counterproductive as statistics and data distribution change. Verify both the execution plan and results.

[Interpolation on TAG tables](#tag-interpolate-plan) · [Interpolate one sensor in a TAG table](/dbms/query/joins/interpolate/#tag-interpolation)

### Join conditions for multiple INNER JOINs {#join-conditions-for-multiple-inner-joins}

For each new table, identify the earlier input and keys it joins to. If two rows on one side and three on the other share an ID, matching on ID alone produces six combinations. Include the device key if the relationship also requires it. When moving a filter, check that an OUTER JOIN still retains the unmatched rows you need. See [Referring to earlier tables in multiple INNER JOINs](/dbms/sql/syntax/select-syntax/#multi-inner-join).

### Key distribution and interpolation cost {#interpolate-key-cost}

Use all identifying columns as in the [factory and device example](/dbms/query/joins/interpolate/#factory-device). If different factories reuse the same device numbers, joining on the device number alone can mix their readings.

| In-memory matching | What to check |
|---|---|
| Many distinct devices | Direct integer equality can narrow the candidate set. |
| Composite integer keys | Multiple keys can be used together when all predicates are direct integer column equalities joined by `AND`. |
| One dominant key | Candidate ranges can remain large. The cost of repeated [UTC clock checks](/dbms/query/provenance/#interpolate-clock) may still fall. |

Expressions inside `ON` and mixed floating-point or DECIMAL comparisons may use other paths. A direct comparison of integer columns projected by [derived inputs](/dbms/query/joins/interpolate/#derived-integer-key) can qualify. Direct TAG lookup and time index replay have [separate conditions](#tag-interpolate-plan).

### When many observations share a key {#splice-cost}

If many observations in a SPLICE JOIN come from one device, check the total and per-key row counts on both sides. Comparing rows can cost more when many share one key than when the same number of rows is spread evenly across keys.

1. Match the device ID types and compare the columns directly as in `ON a.k = b.k`. Keep all conditions needed to distinguish the devices.
2. [Single-key optimization](/dbms/query/joins/splice/#key-cost) reduces repeated comparisons. Grouping by key and sorting by time still use memory and
take time.
3. If you need provenance or an explicit clock, keep these settings the same in each run. Compare output row counts and the preceding observations. When measuring total time, consistently include or exclude fetching and displaying the results.

## Use EXPLAIN {#use-explain}

`EXPLAIN` shows the execution plan without running the query. `EXPLAIN FULL` runs the query, so use it in a controlled environment away from production workloads.

Check the following parts of the plan.

| Item | Question |
|------|------|
| Target tables | Did the engine select the intended tables and views? |
| Scan type | Does the access path match the predicates and indexes? |
| Time range | Is the TAG or LOG partition range restricted? |
| JOIN | Are unnecessary joins processing large inputs? |
| Sorting and aggregation | Does the engine store or sort a large intermediate result? |

Internal object IDs and complete plan strings can change between versions. In automated checks, compare stable plan elements such as table names, scan types and key predicates.

<a id="performance-cte"></a>

### Measure window processing time {#window-timing}

[Window aggregate lab](/assets/dbms/en/9.0/time-series-sql/window-aggregate/samples.zip) · [06-explain.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/06-explain.sql)

Extract the ZIP into an empty `/srv/dfq/window-aggregate` directory on the database server. If you use another directory, update the path in `READ`. Run `06-explain.sql` or the following SQL in a practice database without a table named `WIN4718`. The example stores the integers from 1 through 10,000 in order and compares the functions on 5,011 rows.

```sql
CREATE LOG TABLE WIN4718 (K INTEGER, TS DATETIME);
INSERT INTO WIN4718 SELECT id, FROM_TIMESTAMP(id*1000000000)
FROM READ('/srv/dfq/window-aggregate/window.csv','format=csv','header=true','type.id=LONG');
EXEC TABLE_FLUSH(WIN4718);
EXPLAIN FULL SELECT K,LAG(K,1) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,SUM(K) OVER(ORDER BY TS) AS VAL FROM WIN4718 WHERE K<=5011;
EXPLAIN FULL SELECT K,COUNT(*) OVER() AS VAL FROM WIN4718 WHERE K<=5011;
```

In each execution plan, compare `ACCUM(ms)` on the `CURSOR_FETCH_WINDOW_SORT` row. This time includes fetching rows in sorted order. It differs from the time spent computing the aggregate alone and from the elapsed time for the entire statement.

Apply one window function at a time to the same input. Run each query once to warm up the cache, then at least three more times and compare medians. Try upper bounds of 500, 1,000, 2,000, 5,011 and 10,000. Use the same bound for all three statements in each comparison.

To check the results, remove `EXPLAIN FULL` and add `ORDER BY K` at the end of the SELECT. The table assumes that each integer from 1 through N appears exactly once.

| Function | Row K | K = N = 5,011 |
|---|---|---:|
| `LAG(K, 1)` | NULL on the first row, then K − 1 | 5,010 |
| `SUM(K)` | K × (K + 1) ÷ 2 | 12,557,566 |
| `COUNT(*)` | N | 5,011 |

Remove the practice data only after completing the comparison.

```sql
DROP TABLE WIN4718;
```

### Range access and prior observations in SPLICE JOIN {#splice-plan}

[Reducing repeated key comparisons](#splice-cost) and restricting the input time range are separate optimizations. A range scan is possible when you join two tables directly on equality of a single column, specify the target keys with `=` or `IN` in `WHERE` and set both upper and lower bounds on both time axes.

To establish the initial state, the engine also reads every candidate at the last observation time before the range for each key. These rows allow TIE rules to select a representative. They supply initial state without producing separate events.

In `EXPLAIN`, `SPLICE JOIN (BOUNDED INPUT, PREDECESSOR)` indicates bounded input. Check `KEY RANGE` and `INDEX SCAN` under the join for actual index use. `EXPLAIN FULL` executes the query. Inspect `SM_CURSOR_READ_FETCH` for TAG and `SM_CURSOR_READ` for LOG. [Filter placement](/dbms/query/joins/splice/#splice-range)

### Compare interpolation plans {#compare-interpolation-plans}

When both inputs are derived, the cost of comparing candidates can vary even if `EXPLAIN` lists the same `TIME JOIN`, `INLINE VIEW` and `FULL SCAN` operations. The operation names alone do not tell you how often the engine evaluates `ON`.

Check input counts and key distribution. Compare exact matches and actual interpolation separately. With identical clock settings, verify row counts and values, then repeat measurements of memory and elapsed time including fetching all results.

### Interpolation on TAG tables {#tag-interpolate-plan}

In the [basic exercise](/dbms/query/joins/interpolate/#endpoint-range), use `EXPLAIN FULL` to check time index probes on the right-hand TAG table. Start with a small input because the command runs the SQL.

| Plan entry | What to check |
|---|---|
| `PROBES` | Number of index probes |
| `RHS_ROWS` | Right-side rows read during probes |
| `RANGE` | Ranges of the first three probes in nanoseconds since the epoch |
| `OMITTED_RANGES` | Number of ranges omitted from the display |
| `STMT_PEAK_BYTES_AT_PROBE` | Peak statement memory in bytes up to the probe |

[TAG interpolation lab](/assets/dbms/en/9.0/time-series-sql/tag-interpolate/samples.zip) · [08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql)

Extract the ZIP into the empty directory `/srv/dfq/tag-interpolate` on the database server and run `08-performance.sql` in a separate practice database. The example alternates tags A and B every second. Of the 20,000 rows, 10,000 are for A, all at odd-numbered seconds. The reference time is 10,000 seconds after the epoch.

| Condition | RHS_ROWS | LAT |
|---|---:|---:|
| `NEAREST … TOLERANCE 30s` | 30 | 9999 |
| `INTERPOLATE … MAX GAP 30s` | 30 | 10000 |
| `INTERPOLATE … MAX GAP 5s` | 6 | 10000 |

In this data set, the five seconds before and after the reference time each contain three observations for A. Both interpolations use the values at 9,999 and 10,001 seconds. The rows read in the table are the counts observed with this input and execution plan.

For `ERR-00132`, check the number of reference rows, the equality keys and time index access. A missing observation on one side can extend the search. Before changing `MAX_QPX_MEM`, review [filters that preserve both observations](/dbms/query/joins/interpolate/#prefilter).

## CTE {#cte}

CTEs improve readability but do not automatically improve performance. Inspect the plan for repeated CTE evaluation, filter pushdown into the CTE, and large intermediate results. DBMS 9.0 Standard Edition supports nonrecursive CTEs and WITH RECURSIVE.

For syntax and examples, see [CTE](/dbms/sql/syntax/cte-syntax/).

<a id="performance-operators-tuning"></a>

## Search operators {#search-operators}

| Condition | Check |
|------|------|
| Equality and range comparisons | Column type and index type compatibility |
| `LIKE 'prefix%'` | Whether prefix search and a string index apply |
| leading wildcard | Whether a full scan is affordable |
| `SEARCH`, `ESEARCH` | KEYWORD index and syntax compatibility |
| `REGEXP` | Whether time and other indexed predicates first reduce candidate rows |
| JSON path | Supported table types and JSON indexes |
| IP range | IPV4/IPV6 types and index support |

For exact predicate semantics and index requirements, see [SEARCH, ESEARCH, and REGEXP](/dbms/sql/syntax/search-esearch-regexp-syntax/) and [JSON Operators](/dbms/sql/functions/operators-json/).

<a id="performance-window-functions-considerations-pivot"></a>

<a id="window-functions-and-pivot-ref"></a>

## Window functions and PIVOT {#window-functions-and-pivot}

Long window partition keys and sort keys can increase sorting time and memory use. First restrict the input by time and business key, then check whether the query computes the same window more than once. For PIVOT, limit the number of output categories and decide how to handle unexpected ones.

For syntax, see [Window functions](/dbms/sql/syntax/window-function-over-syntax/) and [PIVOT](/dbms/sql/syntax/pivot-syntax/).

### Choose a frame for the required result {#window-frame-cost}

Machbase 9.0 Standard Edition computes `COUNT(*)` and `COUNT(expr)` once per full partition and reuses the results. To display the total count, omit sorting within the window and specify the display order with `ORDER BY` at the end of SELECT.

A numeric `SUM` from the first row through the current row adds only new values. Moving sums scan the frame for each output row, so choose the width the calculation requires.

| Frame | Maximum rows including the current row |
|---|---:|
| `ROWS CURRENT ROW` | 1 |
| `ROWS 9 PRECEDING` | 10 |
| `ROWS 99 PRECEDING` | 100 |
| `ROWS 999 PRECEDING` | 1,000 |

A `WHERE` filter can change both counts and sums. Check [which rows contribute](/dbms/query/rows/#filter-scope) before filtering. Storing and sorting rows still requires memory.

[Total counts and running sums](/dbms/sql/syntax/window-function-over-syntax/#window-aggregate) · [Measure window processing time](#window-timing)

### Repeated window calls {#window-reuse}

Machbase 9.0 Standard Edition can reuse a preceding result for consecutive identical simple `LAG` or `LEAD` calls in regular SELECT expressions. The input column, integer literal offset, partition keys, sort keys, directions and NULL ordering must all match.

Do not assume the same reuse for complex arguments, dynamic offsets, intervening windows, ROWS or provenance tracking. In the [change and magnitude example](/dbms/sql/syntax/window-function-over-syntax/#window-expressions), compare values and NULL positions in both queries before checking [window processing time](#window-timing).

### Memory use of long TEXT partition keys {#text-window-memory}

Long TEXT keys are stored for each row, even when repeated. Many rows or long keys can exceed `MAX_QPX_MEM` even with few partitions.

For example, storing a 40,001-byte key in each of 2,048 rows takes about 78.1 MiB for the keys alone. This cost applies even if only two topics repeat. The query also uses memory for sorting and processing the results.

1. Select the time range and devices, including any earlier rows needed for comparison.
2. For long topics that appear repeatedly, use a numeric ID with a one-to-one mapping to each topic. Keeping only a prefix can merge separate partitions.
3. Use the same data before and after the change. Compare row counts, preceding values, elapsed time and server memory use.

[Partition by a TEXT value](/dbms/sql/syntax/window-function-over-syntax/#text-partition)

## Before-and-after checklist {#before-and-after-checklist}

- Are result row counts and NULL distributions unchanged?
- Are the time range and time zone the same?
- Did you measure queries before and after warming the cache separately?
- Have you compared concurrent queries as well as individual executions?
- Are there adverse effects on ingestion throughput or memory usage?
- Have you recorded rollback DDL, configuration values, and baseline measurements?

<a id="related-sql-documentation-ref"></a>

## Related SQL documentation {#related-sql-documentation}

| Topic | Details |
|---|---|
| SELECT and time predicates | [SELECT Syntax](/dbms/sql/syntax/select-syntax/) |
| VIEW, CTE, and set operations | [SQL Syntax Reference](/dbms/sql/syntax/) |
| Hints | [SELECT Hints](/dbms/sql/syntax/select-hint-syntax/) |
| Functions and aggregates | [Function Reference](/dbms/sql/functions/) |

## TRANSACTION index order and LIMIT {#transaction-index-order-and-limit}

In Linux Standard Edition, when the equality predicates and the sort key of a single TRANSACTION table match the order of a composite B-tree index, the rows can be read in index order. Once the rows passing the final predicate reach the LIMIT, reading ends, which avoids a full sort and unnecessary candidate reads.

Run this example in a dedicated practice database. If an object with the same name already exists, choose a different name for the example before running it.

```sql
CREATE TRANSACTION TABLE SORT_SAMPLE(
 ID VARCHAR(40) PRIMARY KEY,KIND VARCHAR(16),WS VARCHAR(40),BODY TEXT
);
CREATE INDEX I_SORT_SAMPLE ON SORT_SAMPLE(KIND,WS,ID) INDEX_TYPE BTREE;
INSERT INTO SORT_SAMPLE VALUES('0003','job','w1','third');
INSERT INTO SORT_SAMPLE VALUES('0001','job','w1','first');
INSERT INTO SORT_SAMPLE VALUES('0002','job','w1','second');
EXPLAIN SELECT ID,LENGTH(BODY) FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' ORDER BY ID LIMIT 2;
SELECT ID,BODY FROM SORT_SAMPLE
 WHERE KIND='job' AND WS='w1' AND ID>'0002' ORDER BY ID LIMIT 2;
```

The first query returns 0001 and 0002. The query starting after the last key returns 0003. The index places KIND and WS, which have equality conditions, ahead of the sort key ID. After verifying the results, run `DROP TABLE SORT_SAMPLE` only on the table you created.

### Applicable conditions and the execution plan {#applicable-conditions-and-the-execution-plan}

- Sort directly on signed integer and VARCHAR columns in a single table. Use the same direction for all keys, either ASC or DESC.
- JOINs, aggregates, windows, ROWNUM/SERIESNUM, subqueries, sort expressions and mixed sort directions use the existing execution path.
- Distinguish LENGTH, CAST, and constants in the SELECT list from expressions applied to the sort key itself.
- Check `ORDERED INDEX`, the direction and keys, `FILTER=QP_FINAL` and `EARLY_STOP=QP_LIMIT` in the execution plan. If a residual filter rejects rows, the engine reads more candidates than it returns.

A large OFFSET still requires scanning the preceding rows. For example, OFFSET 4000 and LIMIT 200 require passing through 4,200 rows. For sequential paging, it can be faster to start after the last key on the preceding page. The example uses a unique ID. If the sort key has duplicates, include a unique key in the sort and filter on the last combination of keys from the previous page to avoid missing or repeating rows.

Additional VARCHAR sort information increases index size and the cost of writes and index builds. Compare the results and plans for your queries and measure the time to fetch all rows. This optimization applies to ordered retrieval. It does not provide vector ANN search.

## The execution plan of a recursive CTE {#the-execution-plan-of-a-recursive-cte}

{{< dbms_since "v9.0.0" >}}

`EXPLAIN` shows the plan before execution. `EXPLAIN FULL` runs the query. On a large graph, FULL requires the same resources as the query itself.

| Display | Meaning |
|---|---|
| RECURSIVE CTE WORK | Working set from the preceding iteration that the recursive term reads |
| RECURSIVE CTE RESULT | Accumulated result read by the subsequent query |
| ITERATIONS / ROWS / DUPLICATES | The post-execution iteration, row, and duplicate statistics |

Statistics can show zero before execution. `UNION ALL` reports `DUPLICATES=0` because it leaves duplicates in the accumulated result. Duplicate rows can therefore appear in the output. Multiple references to the same recursive CTE in a statement share its accumulated result. An ordinary nonrecursive CTE can be evaluated several times.

See [Operating recursive queries and reading their plans](/dbms/ai-search/operations/) for depth, path width, read consistency and memory limits.

### Read TAG data for a hierarchy {#read-tag-data-for-a-hierarchy}

For dashboards, bind the root and time range. Carry only the columns needed for traversal. If paths share sensors, use `IN` to count each reading once or `JOIN` for per-path results. Store sensor names with consistent case and formatting for direct comparisons. Restrict the measurement time range.

A `VOLATILE FULL SCAN` in the plan may read only the sensor registry. To check the range of measurements accessed, look for name and time conditions in `KEY RANGE` under `KEYVALUE INDEX SCAN`. The engine keeps recursive results in memory, so limit cycles and depth. Exceeding `MAX_QPX_MEM` or `QUERY_TIMEOUT`, or canceling execution, ends the query with an error.

[Building sensor tutorial](/dbms/tables/tag/patterns-scenarios/#building-sensors)

## The cost of a DFQ file query {#the-cost-of-a-dfq-file-query}

{{< dbms_since "v9.0.0" >}}

For READ, measure column inference during preparation, opening and converting the source, SQL processing and fetching the full result separately. A small `LIMIT` can still incur the cost of inferring the entire schema or sorting TEXT values. Some sorts and aggregates use temporary disk space depending on the memory budget. Each decoder has its own conditions for using temporary space. EXPLAIN FULL runs the query. See [Operating DFQ](/dbms/files/read/operations/).

### Counting MCAP messages {#counting-mcap-messages}

- For a total count, use [COUNT(*) alone](/dbms/files/read/formats/mcap/#count-messages). Machbase can avoid converting unused ROS 2 `uint8[]` values to TEXT.
- `COUNT(data)` skips NULLs. `decode=none` disables body decoding. Compare performance using the same counting rules and [error checks](/dbms/files/read/troubleshooting/#mcap-decode-errors).
- Run the same SQL on the same file several times and compare the median times. Run [EXPLAIN FULL](/dbms/files/read/operations/#source-bytes) separately. The cost of building the results can affect elapsed time even when the amount of input is unchanged.

## Page boundaries {#page-boundaries}

{{< dbms_since "v9.0.0" >}}

Distinguish the number of rows OFFSET skips from the number FETCH reads. If measurements share a timestamp, add a unique key to the sort order. For example, when two sensors record readings at the same time, the timestamp alone may not determine which row ends the first page. Choose keys that distinguish every row at that time, then check page counts and look for repeated IDs across pages.

[SELECT syntax](/dbms/sql/syntax/select-syntax/) · [Moving between pages](#transaction-index-order-and-limit)
