---
type: dbms
title: Choose LOG indexes and check search results
weight: 60
toc: true
description: Choose indexes for time ranges, numeric values, and words in messages. Check the execution plan and returned rows.
nextstep: tables/log/operations-lifecycle
aliases:
  - /dbms/log-table-usage/index-performance/
  - /dbms-9.0/log-table-usage/index-performance/
---

{{< dbms_since >}}

Matching error level 3 and finding the word `timeout` in a message require different predicates.
Consider LSM for value comparisons and KEYWORD for word searches. In the exercise, searching for `timeout`
selects events 2 and 3.

If search results are unexpected, first check [how SEARCH differs from LIKE](/dbms/tables/log/text-search-keyword-index/).
If only the newest rows are missing, compare [when the storage buffer and index process rows](#when-data-and-indexes-become-visible-ref).

<a id="index-tuning-log"></a>

<a id="choose-indexes-ref"></a>

## Choose indexes {#choose-indexes}

| Query predicate | Index to consider | What to check |
|---|---|---|
| Values and ranges for numeric, DATETIME, and other supported types | LSM | Supported types for the predicate and the actual execution plan |
| Words and token patterns in VARCHAR or TEXT | KEYWORD | Use SEARCH or ESEARCH. Their results have different meanings from LIKE. |
| Repeated-value analysis on supported types | BITMAP | Value distribution, encoding, ingestion cost, and storage cost |

For LOG ranges on `_arrival_time`, try the built-in time access path first. Avoid adding a redundant
index. Check supported types and properties in [INDEX syntax](/dbms/sql/syntax/index-syntax/)
before applying composite index designs from another RDBMS.

<a id="compare-results-before-and-after-index-creation-ref"></a>

## Compare results before and after index creation {#compare-results-before-and-after-index-creation}

```sql
CREATE LOG TABLE ch7_index (
    event_id   INTEGER,
    event_time DATETIME,
    severity   SHORT,
    message    VARCHAR(256)
);
INSERT INTO ch7_index VALUES (
    1, TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1, 'service started');
INSERT INTO ch7_index VALUES (
    2, TO_DATE('2026-01-01 10:01:00', 'YYYY-MM-DD HH24:MI:SS'), 3, 'database timeout');
INSERT INTO ch7_index VALUES (
    3, TO_DATE('2026-01-01 10:02:00', 'YYYY-MM-DD HH24:MI:SS'), 3, 'connection timeout');

EXPLAIN SELECT event_id FROM ch7_index WHERE severity = 3;

CREATE INDEX ch7_index_time ON ch7_index(event_time) INDEX_TYPE LSM;
CREATE INDEX ch7_index_message ON ch7_index(message) INDEX_TYPE KEYWORD;
CREATE INDEX ch7_index_severity ON ch7_index(severity)
    INDEX_TYPE BITMAP BITMAP_ENCODE = RANGE;

EXEC TABLE_FLUSH(ch7_index);
EXEC INDEX_FLUSH(ch7_index);

EXPLAIN SELECT event_id FROM ch7_index WHERE severity = 3;
EXPLAIN SELECT event_id FROM ch7_index WHERE message SEARCH 'timeout';

SELECT event_id FROM ch7_index
 WHERE message SEARCH 'timeout'
 ORDER BY event_id;
```

This command lists indexes in machsql. In an SDK, stop after the preceding SQL.

```text
SHOW INDEXES;
```

Searching for `timeout` returns events 2 and 3. The execution plans for the same three rows differ
as follows.

| Predicate | Before index creation | Example after index creation |
|---|---|---|
| `severity = 3` | `FULL SCAN` | `INDEX SCAN` and `BITMAP RANGE` |
| `message SEARCH 'timeout'` | [Search fails](/dbms/tables/log/constraints-errors-troubleshooting/) without a KEYWORD index | `INDEX SCAN` and `KEYWORD` |

Identifiers and execution plans can vary across installations. Check the actual predicate used
before relying on a numeric index ID.

<a id="when-data-and-indexes-become-visible-ref"></a>

## When data and indexes become visible {#when-data-and-indexes-become-visible}

`TABLE_FLUSH` flushes table data, whereas `INDEX_FLUSH` waits for index building to progress. Use
them separately as shown when comparing plans and timings before and after index creation.

An index can exist before all ingested data has been indexed. Build lag can affect search cost.
However, calling both commands for every inserted row reduces the benefit of batch ingestion. In
production, monitor ingestion rate and background processing rate together, and synchronize only at
required points.

Do not reinsert data simply because indexing is delayed. Check the source row count and index state
separately before retrying to avoid duplicates.

<a id="performance-measurement-criteria-ref"></a>

## Performance measurement criteria {#performance-measurement-criteria}

Use the same data volume, predicate values and concurrent ingestion load before and after index
creation. Record repeated query times, ingestion throughput, index space and build lag along with
the single-run time. LIKE and REGEXP evaluate the original text. Limit the time range first to
reduce the records they inspect. Creating a KEYWORD index does not turn LIKE into SEARCH.

```sql
DROP INDEX ch7_index_severity;
DROP INDEX ch7_index_message;
DROP INDEX ch7_index_time;
DROP TABLE ch7_index;
```

If the plan is difficult to interpret, compare the query and EXPLAIN output together. The diagnostic
sequence in [Index Tuning](/dbms/operations/tuning/index-tuning/) helps identify the next checks.
