---
type: dbms
title: "Isolate a slowdown"
weight: 10
toc: true
description: "Separate the time a user waits from server processing time. Change one factor at a time and check that the results still match."
aliases:
  - /dbms/performance-tuning/performance-approach/
  - /dbms/performance-tuning/checklist-performance-diagnosis/
  - /dbms-9.0/performance-tuning/performance-approach/
  - /dbms-9.0/performance-tuning/checklist-performance-diagnosis/
---

{{< dbms_since >}}

If only the dashboard showing yesterday’s average for one machine opens slowly each morning, separate connection wait, server query processing, and result retrieval. For the same SQL, keep the date range, number of tags, and aggregation interval comparable.

## 1. Record reproduction conditions {#1-record-reproduction-conditions}

- Slow SQL or ingestion path
- Start and end times, database, and user
- Target table, time range, row count, and result count
- Concurrent sessions, queries, and Appenders
- Latency and throughput during normal operation and the incident
- Recent deployment, schema, configuration, or data distribution changes

## 2. Check resource bottlenecks {#2-check-resource-bottlenecks}

The following Linux example checks device and process status. `iostat` is part of the sysstat package.

```bash
iostat -x 1 5
top -b -n 1
free -h
```

Compare CPU, I/O, and memory metrics with normal baselines rather than fixed thresholds. Distinguish brief spikes from sustained saturation, and align OS metric timestamps with server traces and query times.

## 3. Inspect active operations {#3-inspect-active-operations}

```sql
SELECT sess_id, id AS stmt_id, state, record_size, query
FROM V$STMT
ORDER BY sess_id, id;

SELECT id, user_name, user_ip, login_time, client_type
FROM V$SESSION
ORDER BY login_time DESC;
```

Match `SESS_ID` in the first result to `ID` in the second to identify the user and client behind a long-running statement. Check whether other connections are running the same SQL. Completed statements may no longer appear. Record the sampling time and compare the [server logs](/dbms/operations/admin/diagnosis-observability/#server-log). Use `DESC` in machsql to check virtual table columns on your version.

## 4. Check execution plans and query ranges {#4-check-execution-plans-and-query-ranges}

For a slow SELECT, use `EXPLAIN` to inspect tables, scan types, key ranges, filters, and joins. Check that TAG and LOG queries include a time range and that functions or casts do not prevent predicates from using index ranges.

For details, see [Query and Analysis Tuning](/dbms/operations/tuning/performance-query-tuning/).

## 5. Change one factor and measure again {#5-change-one-factor-and-measure-again}

Narrow down possible changes in this order — queries, indexes, batches, concurrency, caches, and configuration. Change one item at a time and compare the following under the same conditions.

| Item | Compare |
|------|--------|
| Queries | Response time distribution, result rows, execution plans |
| Ingestion | Rows/s, server processing response latency, failure counts |
| Server | CPU, I/O, memory, sessions |
| Side effects | Other query latency, reduced ingestion, restart impact |

| Change made | If results differ, check whether… |
|---|---|
| Shorten the query period | The filter dropped a previous observation or cumulative value needed at the start |
| Join a reference table | Multiple matches on one key increased counts or totals |
| Increase ingestion batch size | Rows from a failed or retried final batch counted as successes |

Revert to the recorded previous value if a change provides no benefit or causes substantial side effects. Consider schema or storage structure changes last, after preparing a test environment and recovery procedure.

## Final diagnostic checklist {#final-diagnostic-checklist}

- Have you compared current operations and sessions with normal baselines?
- Have you checked the execution plan using the actual SQL and time range?
- Have you assessed the ingestion cost of index and ROLLUP changes?
- Have you aligned OS and server metrics with the same operation?
- Have you applied configuration and schema changes one at a time?
- Did you record the rollback setting and new measurements?
