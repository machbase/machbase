---
type: dbms
title: Search server logs and count errors by hour
weight: 90
toc: true
description: Find a timeout on web-02, inspect other errors in the same hour, and count events by severity.
nextstep: tables/log/operations-lifecycle
aliases:
  - /dbms/log-table-usage/patterns-scenarios/
  - /dbms-9.0/log-table-usage/patterns-scenarios/
---

{{< dbms_since >}}

At 10:20, you receive a report of slow database responses on `web-02`. Searching only for messages
containing `timeout` could miss other errors that occurred at the same time.

1. Prepare [five sample events and a keyword index](#storage-log-text-search-logs).
2. [Search by word and severity separately](#query-by-error-and-time-range-ref) and compare events 3 and 4.
3. [Aggregate by time and severity](#aggregate-by-hour-and-severity-ref-2) to compare the incident window with other periods.

<a id="use-cases-log"></a>

<a id="source-events-and-current-state-ref"></a>

## Source events and current state {#source-events-and-current-state}

Append a new LOG row whenever an event occurs. Mutable reference data, such as a device's current
name or location, can be kept in LOOKUP. If historical state is required, retain the values in the
event or design separate history.

The same approach applies to security events and job tracking. Consider TAG first for measurement
aggregation by sensor name, or TRANSACTION for business-row updates and transactions.

<a id="storage-log-text-search-logs"></a>

<a id="create-logs-and-indexes-ref"></a>

## Create logs and indexes {#create-logs-and-indexes}

Explicit arrival timestamps make time predicates comparable regardless of the execution date. This
exercise inserts in ascending order into an empty table. For ordinary collection, keep the source
event time in a separate DATETIME column.

```sql
CREATE LOG TABLE ch7_app (
    event_id INTEGER,
    host     VARCHAR(32),
    level    VARCHAR(16),
    message  TEXT
);
CREATE INDEX ch7_app_message ON ch7_app(message) INDEX_TYPE KEYWORD;

INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
        1, 'web-01', 'INFO', 'service started');
INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 10:10:00', 'YYYY-MM-DD HH24:MI:SS'),
        2, 'web-01', 'WARN', 'slow response');
INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 10:20:00', 'YYYY-MM-DD HH24:MI:SS'),
        3, 'web-02', 'ERROR', 'database timeout');
INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 10:30:00', 'YYYY-MM-DD HH24:MI:SS'),
        4, 'web-02', 'ERROR', 'connection refused');
INSERT INTO ch7_app(_arrival_time, event_id, host, level, message)
VALUES (TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'),
        5, 'web-01', 'INFO', 'normal service');

EXEC TABLE_FLUSH(ch7_app);
EXEC INDEX_FLUSH(ch7_app);
SELECT COUNT(*) AS received_rows FROM ch7_app;
```

The inserted row count is 5. Before repeating the exercise, confirm that the final DROP ran. Simply
resending data can create duplicate rows.

<a id="query-by-error-and-time-range-ref"></a>

## Query by error and time range {#query-by-error-and-time-range}

```sql
SELECT event_id, host, message FROM ch7_app
 WHERE _arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND _arrival_time <  TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND message SEARCH 'timeout'
 ORDER BY event_id;

SELECT event_id, host, level, message FROM ch7_app
 WHERE _arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND _arrival_time <  TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND level = 'ERROR'
 ORDER BY event_id;
```

The first query selects event 3 on web-02. The second selects events 3 and 4. Start with one word,
then inspect other errors on the same host during that period. Widen the time range only as needed
and keep a time condition in place.

<a id="aggregate-by-hour-and-severity-ref"></a>

<a id="aggregate-by-hour-and-severity-ref-2"></a>

## Aggregate by hour and severity {#aggregate-by-hour-and-severity}

```sql
SELECT TO_CHAR(_arrival_time, 'YYYY-MM-DD HH24') AS event_hour,
       level, COUNT(*) AS event_count
  FROM ch7_app
 WHERE _arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND _arrival_time <  TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 GROUP BY TO_CHAR(_arrival_time, 'YYYY-MM-DD HH24'), level
 ORDER BY event_hour, level;
```

| event_hour | level | event_count |
|---|---|---|
| 2026-01-01 10 | ERROR | 2 |
| 2026-01-01 10 | INFO | 1 |
| 2026-01-01 10 | WARN | 1 |
| 2026-01-01 11 | INFO | 1 |

This query aggregates source LOG rows. It does not automatically use TAG ROLLUP. As data grows,
check the query range and execution plan, then separately assess whether preaggregation is needed.

A common mistake is applying `DURATION 1 HOUR` to data with fixed timestamps. That predicate uses
the current time and may exclude the samples on another execution date. Distinguish recent-log
queries in production from reproducible fixed-time queries.

<a id="collection-and-retention-ref"></a>

## Collection and retention {#collection-and-retention}

Continue with [Append Ingestion](/dbms/tables/log/data-input-mutation/) for continuous collection. For long-term
operation, also define a [Retention Policy](/dbms/tables/log/operations-lifecycle/). Source logs, backups, and
separate aggregates can require different retention periods.

```sql
DROP TABLE ch7_app;
```

Once the results match, substitute fields and messages from a few actual logs. Testing whether a
small sample answers the same questions makes issues easier to identify before migrating the full
collection pipeline.
