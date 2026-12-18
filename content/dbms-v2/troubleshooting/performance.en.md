---
type: dbms-v2
title: "Slow queries, empty results, and memory errors"
weight: 40
toc: true
description: "Choose what to inspect based on whether the request is slow, returns unexpected data, or ends in an error."
original: /dbms/troubleshooting/performance/
---

{{< dbms_since >}}

| Symptom | Where to look |
|---|---|
| Only one query is slow. | [Query time and execution plan](#slow) |
| Rows are missing or have unexpected times right after ingestion. | [Connection target and time range](#search-results) |
| `ERR-02391` on rows with the same timestamp | [Tie-breaking criteria](/dbms-v2/troubleshooting/tie-conflict/) |
| `MAX_QPX_MEM` errors or a spike in process memory | [Where memory is used](#memory-out-of) |
| Waits or `ERR-02031` while another session writes | [TRANSACTION conflicts](#write-conflict) |

<a id="slow"></a>

## A query is slow {#a-query-is-slow}

Record the affected SQL, bind value ranges, start and end times, and expected and actual row counts.

First inspect running statements from a separate administration connection. Find matching wait-time increases in the collector or application logs for the same period.

```sql
SELECT ID, SESS_ID, STATE, QUERY
  FROM V$STMT
 ORDER BY ID;
```

Place `EXPLAIN` before the actual `SELECT` that runs slowly. The example below shows the form. To practice first, use the [runnable LOG example](/dbms-v2/operations/tuning/performance-query-tuning/#reproducible-example). `EXPLAIN FULL` executes the query, so avoid starting with a costly production statement.

```text
EXPLAIN SELECT ...;
```

Review these parts of the execution plan.

- Are time and tag predicates applied early enough?
- Are large tables scanned repeatedly without need?
- Do join key types and value formats match?
- Is the required index or ROLLUP actually used?
- Are unnecessary columns or rows being read?

The current MINMAX cache property is `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE`. Record the current value and execution plan before changing it, then compare in an isolated environment. Follow [Performance Tuning](/dbms-v2/operations/tuning/) for the detailed procedure.

<a id="search-results"></a>

## Query results differ from expectations {#query-results-differ-from-expectations}

If the server receives an event today that equipment recorded yesterday, the event time can differ from `_ARRIVAL_TIME` in LOG. The example below checks the full range of server arrival times. Replace `target_log` with your LOG table. For example, use `FROM ALARM_LOG` for a table named `ALARM_LOG`. If you cannot find the table, check the database name and owner in the application configuration first. `_ARRIVAL_TIME` is the server arrival time of a LOG row.

```sql
SELECT COUNT(*), MIN(_ARRIVAL_TIME), MAX(_ARRIVAL_TIME)
  FROM target_log;
```

| Result | Action |
|---|---|
| `ERR-02025` | The table was not found. Recheck the connected database, owner and table name. |
| Count is 0 | The table exists, but it has no rows to read. Check successful input counts and retention policies. |
| Count is positive | Compare the earliest and latest arrival times with the active time filter. |

1. Verify the target database, owner, and table name.
2. Read a small sample without filters to check data presence and actual timestamps.
3. Check the connection time zone and how input string time zones are interpreted.
4. Check tag names, case, and boundary operators (`>`, `>=`, `<`, `<=`).
5. For ROLLUP results, check the gap and update state.

Midnight UTC and 09:00 in Seoul represent the same instant. Check the [time zone settings](/dbms-v2/reference/configuration/configuration-timezone/) and any `Z` or offset in the source. Repeat the query with the same conditions. Check the time zone on the connection and session. There is no need to look for a server property named `DEFAULT_TIMEZONE`.

Immediately after ingestion, also check the APPEND success count, error notifications and transaction commit status. One empty query is insufficient reason to reload the source. If the query uses aggregates, inspect [ROLLUP status and processing range](/dbms-v2/troubleshooting/rollup/) as well. `SHOW ROLLUPGAP` is a machsql command.

```sql
SHOW ROLLUPGAP;
SELECT * FROM V$ROLLUP;
```

<a id="memory-out-of"></a>

## Insufficient memory {#insufficient-memory}

| Symptom | First adjustment to test |
|---|---|
| Only one statement fails with long TEXT keys or a large sort. | [Key length and input range](/dbms-v2/operations/tuning/performance-query-tuning/#text-window-memory), number of output columns |
| The number of recursive paths grows rapidly. | Traversal depth and cycle exclusion conditions |
| The whole server slows down as concurrency rises. | Concurrent requests from the pool and combined memory for temporary sorts and caches |
| Memory spikes only in the application receiving results. | Number of result rows the client retains at once |

```sql
SELECT * FROM V$SYSMEM;
SELECT ID, SESS_ID, STATE, QUERY FROM V$STMT ORDER BY ID;
```

Check OS memory, swap, and OOM records alongside Machbase logs from the same time. Separately reproduce queries fetching large results at once, large joins and sorts, excessive concurrency, and large client fetch or Append buffers.

Query `V$PROPERTY` to see the current values. Check permitted ranges and how to make changes in the [configuration reference](/dbms-v2/reference/configuration/configuration/). Load-test one change at a time before applying it.

## Write locks and stale read snapshots {#write-conflict}

{{< dbms_since "v9.0.0" >}}

If another connection is changing the same TRANSACTION row or unique key, your request may wait until that operation finishes. A longer timeout alone cannot resolve a conflict caused by an old read snapshot. `ERR-02031` also occurs on DDL conflicts involving objects. Identify the failed statement first.

- For DDL, check [the target and dependent object changes](/dbms-v2/operations/admin/checklist-schema-alter/#handle-ddl-conflicts) before retrying.
- For DML, identify the conflict in [Locks and snapshots with two connections](/dbms-v2/tables/transaction/locking-conflict-timeout/). If you need a new read snapshot, assess the impact of rolling back the entire preceding transaction, then start again with the read.

After taking action, verify that the waiting statement has finished, ingestion and queries have resumed and no duplicate requests remain for the same business key.
