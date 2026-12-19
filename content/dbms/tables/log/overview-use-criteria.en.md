---
type: dbms
title: When to use a LOG table
weight: 10
toc: true
description: Decide when to store one row per event, such as a reconnect, alarm, or received message.
nextstep: tables/log/table-structure-schema
aliases:
  - /dbms/log-table-usage/overview-use-criteria/
  - /dbms-9.0/log-table-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

A device reports a lost connection followed by a reconnection. To find how often it disconnected
last night, keep both records. A LOG table appends **one row per event**, so you can find it later
by time and message.

To update just the current connection state, consider [VOLATILE](/dbms/tables/volatile/)
or [LOOKUP](/dbms/tables/lookup/). For temperature history per device and statistics by interval,
consider [TAG](/dbms/tables/tag/).

<a id="overview-log-characteristics"></a>

<a id="log-table-characteristics-ref"></a>

## LOG table characteristics {#log-table-characteristics}

LOG suits streams of individual events such as application errors, requests blocked by security
devices, and job starts and finishes. Machbase adds `_arrival_time` automatically alongside your
columns. You can combine time ranges with message searches.

The following example shows the difference between event time and ingestion time.

```sql
CREATE LOG TABLE ch7_overview (
    event_time DATETIME,
    device     VARCHAR(32),
    message    VARCHAR(128)
);

INSERT INTO ch7_overview VALUES (
    TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    'DEV-01', 'connection restored'
);

SELECT _arrival_time, event_time, device, message FROM ch7_overview;

DROP TABLE ch7_overview;
```

Run the input above once on an empty practice table. You should see one row for `DEV-01` with the
message `connection restored`. The `event_time` is fixed at 10 a.m. on January 1, 2026. The `_arrival_time`
depends on the server clock at execution. See the [time model](/dbms/tables/log/arrival-time-model/)
for explicit arrival times and adjustments for out-of-order input.

<a id="overview-log-use-criteria"></a>

<a id="when-to-use-this-table-ref"></a>

## When to use this table {#when-to-use-this-table}

Consider LOG when you often search for errors in the past hour, requests from a particular IP address
or messages containing timeout, and you can leave stored rows unchanged. Use the Append API for
continuous input and loading tools for initial data or batches of files.

The inability to update rows does not by itself make audit data tamper-proof. Design deletion
privileges, access controls, retention policies, and backups separately.

Pay particular attention to retransmission. Resending an event may store another row. LOG has no
PRIMARY KEY or UNIQUE constraints, so do not expect automatic deduplication. Retain the source event
ID and define retry and duplicate-handling policies during collection.

<a id="overview-log-not-use"></a>

<a id="comparison-with-other-tables-ref"></a>

## Comparison with other tables {#comparison-with-other-tables}

| Main workload | Table to consider first | Decision criteria |
|---|---|---|
| Measurements by sensor name and time-series aggregates | TAG | Name/time-axis queries and ROLLUP |
| Current reference data, such as device names and installation locations | LOOKUP | Query and modify small reference datasets |
| Order status changes, row deletion, and transaction processing | TRANSACTION | Modify rows and process operations as transactions |
| In-memory state that may be lost on restart | VOLATILE | Keep separate from source logs requiring permanent retention |

LOG does not support general `UPDATE` or `DELETE WHERE` with arbitrary predicates. You can append
correction events, but must store the original ID and correction reason and decide in the
application which corrections queries apply. If updates are routine, another table type is a clearer
choice.

<a id="overview-log-design-flow"></a>

<a id="design-criteria-ref"></a>

## Design criteria {#design-criteria}

Decide whether the analysis needs event time or collection time. Identify common filters such as
device, severity and IP address. Keep these in separate columns so queries can use them without
parsing raw messages every time. Define retention as well. Disk use will keep increasing if you
set up ingestion and defer deletion.

The next section, [Schema Design](/dbms/tables/log/table-structure-schema/), translates these requirements into
columns. If the choice is unclear, compare representative events alongside the queries you expect to
run.
