---
type: dbms
title: LOG event time and _arrival_time
weight: 100
toc: true
description: Query an event that arrived a day late and check when out-of-order timestamps are adjusted or rejected.
nextstep: tables/log/query-analysis
aliases:
  - /dbms/log-table-usage/arrival-time-model/
  - /dbms-9.0/log-table-usage/arrival-time-model/
---

{{< dbms_since "v8.5.0" >}}

An alarm that occurred at 11 p.m. on January 1 arrived at 10:01 a.m. on January 2 after connectivity
returned. Which date should you query? Use **January 1** for the incident report and **January 2**
to verify collection.

| Question | Values for the example |
|---|---|
| Events that occurred on site on January 1 | User column `event_time` from midnight on the 1st inclusive to midnight on the 2nd exclusive |
| Logs collected on January 2 from 10:00 to 10:01 a.m. | Use `DURATION` to include both endpoints of `_arrival_time` |
| Records affected by cleanup | Check the [retention policy](/dbms/tables/log/operations-lifecycle/) and `_arrival_time` |

<a id="time-model-arrival-time"></a>

<a id="event-time-and-arrival-time-ref"></a>

## Event time and arrival time {#event-time-and-arrival-time}

A user-defined DATETIME column such as `event_time` answers when the event occurred. The
automatically created `_arrival_time` is the basis for LOG time-range access and retention deletion.
If omitted, it uses the server time. However, explicit input and out-of-order adjustment mean that
it does not always represent the actual network reception time.

DATETIME represents values in nanoseconds. This does not mean the server clock measures every
timestamp with nanosecond precision. Once stored, a timestamp cannot be corrected with UPDATE on a
LOG table.

<a id="query-late-events-ref"></a>

## Query late events {#query-late-events}

<figure class="dbms-figure">
<figcaption>Alarms from different days in one arrival interval</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="Event 2 occurred at 23:00 on January 1 and arrived at 10:01 on January 2. Event 1 occurred at 09:59 on January 2 and arrived at 10:00." viewBox="0 0 760 245" xmlns="http://www.w3.org/2000/svg">
<title>Alarms from different days in one arrival interval</title>
<text x="112" y="31" class="flow-label">Record</text>
<text x="263" y="31" class="flow-label">Jan 1</text>
<text x="545" y="31" class="flow-label">Jan 2</text>
<rect x="169" y="48" width="188" height="156" rx="8" fill="var(--sand)"/>
<rect x="366" y="48" width="367" height="156" rx="8" fill="var(--mist)"/>
<path d="M361 45 V206" fill="none" stroke="var(--dim)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="93" y="100">Event 1</text>
<text x="93" y="170">Event 2</text>
<path d="M435 95 H589 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<path d="M252 163 H673 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<circle cx="435" cy="95" r="6" fill="var(--b)"/>
<circle cx="252" cy="163" r="6" fill="var(--a)"/>
<text x="435" y="79">09:59 event</text>
<text x="593" y="79">10:00 arrival</text>
<text x="252" y="147">23:00 event</text>
<text x="663" y="147">10:01 arrival</text>
<text x="470" y="187" class="flow-detail">Previous day’s alarm</text>
<text x="265" y="226" class="flow-label">Jan 1 · event 2</text>
<text x="550" y="226" class="flow-label">Jan 2 · arrivals 1 and 2</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>Event 1</strong><br>Jan 2, 09:59 event → Jan 2, 10:00 arrival</div>
<div><strong>Event 2</strong><br>Jan 1, 23:00 event → Jan 2, 10:01 arrival</div>
<div><strong>Compare results</strong><br>Event 2 occurred on January 1. Events 1 and 2 arrived during the interval on January 2.</div>
</div>
<p>Horizontal positions show event order. The example supplies both arrival times explicitly so you can compare them with occurrence times.</p>
</figure>

This example inserts explicit arrival timestamps in ascending order into an empty table.

```sql
CREATE LOG TABLE ch7_time (
    event_id   INTEGER,
    event_time DATETIME,
    message    VARCHAR(64)
);

INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1,
        TO_DATE('2026-01-02 09:59:00', 'YYYY-MM-DD HH24:MI:SS'), 'normal arrival');
INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 10:01:00', 'YYYY-MM-DD HH24:MI:SS'), 2,
        TO_DATE('2026-01-01 23:00:00', 'YYYY-MM-DD HH24:MI:SS'), 'delayed arrival');

SELECT event_id
  FROM ch7_time
 WHERE event_time >= TO_DATE('2026-01-01', 'YYYY-MM-DD')
   AND event_time <  TO_DATE('2026-01-02', 'YYYY-MM-DD')
 ORDER BY event_id;

SELECT event_id
  FROM ch7_time
 DURATION FROM TO_DATE('2026-01-02 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-02 10:01:00', 'YYYY-MM-DD HH24:MI:SS');
```

Querying by event time selects only event 2. Querying by arrival time selects both 1 and 2. Keep
the original event time even for a late arrival.

<a id="adjustments-for-out-of-order-timestamps-ref"></a>

## Adjustments for out-of-order timestamps {#adjustments-for-out-of-order-timestamps}

`DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE` controls what happens when the next arrival time is earlier
than the previous one. Compare the settings in Standard Edition.

| Value | Handling of out-of-order input |
|---|---|
| 1, default (`TRUE`) | Adjust to 1 ns after the previously stored `_arrival_time` |
| 0 (`FALSE`) | Reject the insert with a time-inversion error |

Equal timestamps are not out of order, so this rule does not guarantee a unique timestamp for every
row. To guarantee ordering when timestamps are equal, add another key, such as an event number, to
ORDER BY.

This optional exercise reuses the preceding table. Inspect the setting first and run the example
only in a practice environment where the value is `TRUE` or 1. Leave production settings unchanged.

```sql
SELECT NAME, VALUE FROM V$PROPERTY
 WHERE NAME = 'DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE';
```

When `V$PROPERTY` shows `TRUE`, the value corresponds to 1 in the comments below. If it shows `FALSE`,
skip the next input.

```sql
-- Run with setting 1. Setting 0 should reject the insert.
INSERT INTO ch7_time(_arrival_time, event_id, event_time, message)
VALUES (TO_DATE('2026-01-02 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 3,
        TO_DATE('2026-01-02 08:59:00', 'YYYY-MM-DD HH24:MI:SS'), 'inverted arrival');

SELECT event_id,
       TO_CHAR(_arrival_time, 'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn') AS stored_time
  FROM ch7_time
 ORDER BY event_id;
```

With setting 1, the server adjusts the supplied 09:00 arrival time for event 3 to `2026-01-02 10:01:00 000:000:001`.
Its event time stays unchanged. Allowing out-of-order input does not guarantee that the server
preserves every historical arrival time.

<a id="data-migration-considerations-ref"></a>

## Data migration considerations {#data-migration-considerations}

To preserve source `_arrival_time` values, normally insert into an empty target in ascending order.
Even sorted input can be adjusted or rejected if the target already contains newer rows or
concurrent ingestion intervenes. Do not mix migration and ordinary real-time collection in the same
table.

`DURATION` filters by `_arrival_time`. To filter by event time instead, use `event_time` as a separate
condition. If the range still differs after you match time zones and date formats, check which
column your query uses. For boundary handling and display order, continue to [Query examples](/dbms/tables/log/query-analysis/).

```sql
DROP TABLE ch7_time;
```

When reporting a time discrepancy, include the original time, stored time and setting value. Comparing
all three helps distinguish conversion issues from time adjustments.
