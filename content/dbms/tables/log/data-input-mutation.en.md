---
type: dbms
title: Insert LOG events and handle retries
weight: 40
toc: true
description: See how the same event can be stored twice and decide which SQL, Append, or file inputs to retry.
nextstep: tables/log/arrival-time-model
aliases:
  - /dbms/log-table-usage/data-input-mutation/
  - /dbms-9.0/log-table-usage/data-input-mutation/
---

{{< dbms_since >}}

A collector receives no reply and resends `evt-001`. If the server had already processed the first
request, LOG retains **two rows** with the same ID. To separate retries from actual event counts,
define the scope of the source IDs alongside the collector’s retry policy.

{{< dbms-path "Check the input path" "Insert one event" "Check both timestamps" "Resend the same ID" "Compare counts" >}}

Start the exercise with SQL. Then see [Append for continuous ingestion](#append-transmission-and-error-handling-ref)
and [file input](/dbms/ingestion/).

<a id="original-85-inserting-data"></a>

<a id="sql-insert-ref"></a>

## SQL INSERT {#sql-insert}

```sql
CREATE LOG TABLE ch7_input (
    event_time DATETIME,
    event_id   VARCHAR(32),
    device     VARCHAR(32),
    message    VARCHAR(128)
);

INSERT INTO ch7_input(event_time, event_id, device, message)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
        'evt-001', 'DEV-01', 'connection timeout');

SELECT _arrival_time, event_time, event_id, device, message
  FROM ch7_input;
```

The result has one row. `event_time` is the fixed event time. Because you omitted `_arrival_time`,
the input path uses server time. Default settings may adjust out-of-order times, so the stored
value can differ from the precise reception time. See the [time model](/dbms/tables/log/arrival-time-model/)
for details.

Next, check what happens when the same event is inserted again.

```sql
INSERT INTO ch7_input(event_time, event_id, device, message)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
        'evt-001', 'DEV-01', 'connection timeout');

SELECT event_id, COUNT(*) AS received_rows
  FROM ch7_input
 GROUP BY event_id;

DROP TABLE ch7_input;
```

The count for `evt-001` is 2. LOG does not deduplicate events with the same name. Successful
transmission by the collector and exactly-once storage of a source event are separate concerns.

<a id="choose-an-ingestion-method-ref"></a>

## Choose an ingestion method {#choose-an-ingestion-method}

| Situation | Initial choice | Also check |
|---|---|---|
| Small inserts or functional checks | SQL INSERT | Column list, types, and date format |
| Continuous bulk ingestion from applications | SDK Append | Buffer transmission, row-level failures, and reconnection policy |
| CSV read by a client | csvimport and machloader | Column mapping and rejected-row files |
| Load files accessible to the server | LOAD DATA INFILE | Server path and file access permissions |

SQL INSERT incurs processing overhead for each statement. For continuous bulk ingestion, consider
the Append API, which sends rows in batches. For runnable code in your language, see
[Development and Application Integration](/dbms/connect/).

<a id="append-transmission-and-error-handling-ref"></a>

## Append transmission and error handling {#append-transmission-and-error-handling}

After a row is passed to an Appender, it may still be in a client buffer. Check the SDK's flush and
close behavior, and handle remaining buffers and connections on exception paths as well as normal
shutdown.

A successful call does not necessarily mean every row was stored. SDKs expose results differently,
through return values, error callbacks, or success/failure counts at close. First test a small batch
deliberately containing oversized values, NULL values, and date-conversion errors.

Pay attention if a connection closes before an acknowledgment arrives. A retry can send an already
stored batch again, so keep the original event IDs and the processing position. ROLLBACK on TRANSACTION
tables cannot undo a LOG INSERT or Append.

<a id="file-loading-and-mapping-ref"></a>

## File loading and mapping {#file-loading-and-mapping}

Prepare samples containing Korean text, empty strings, NULL values, long messages, and different
time zones. Check the source field count and target column order before processing the full file.
Retain rejected-row files and logs so the same errors can be investigated later.

For complete commands, see
[Data Ingestion, Loading, and Export](/dbms/connect/data-input-load-export/).
To preserve `_arrival_time` during historical migration, check both sort order and existing target
data. For ordinary collection, it is safer to store historical event timestamps in a separate
`event_time` column.

When a batch fails, start with a single failed source row. Compare its field values, destination
types and the input API used.

## Input with time zone offsets {#input-with-time-zone-offsets}

{{< dbms_since "v9.0.0" >}}

Check for Z or an explicit offset first. DATETIME without an offset follows the input session zone.
Auto-detection interprets .1 as 100 ms.

[ISO 8601](/dbms/sql/functions/datetime/#iso90)
