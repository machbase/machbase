---
type: dbms
title: LOG time ranges, DURATION, and device joins
weight: 50
toc: true
description: Compare adjacent WHERE ranges with inclusive DURATION windows, order events with equal times, and attach device names.
nextstep: tables/log/text-search-keyword-index
aliases:
  - /dbms/log-table-usage/query-analysis/
  - /dbms-9.0/log-table-usage/query-analysis/
---

{{< dbms_since >}}

Count alerts by hour between 10 a.m. and noon. Two arrived at exactly 11 a.m. If both intervals
include 11 a.m., those two alerts count twice.

| Purpose | How to choose the interval |
|---|---|
| Count each row once across consecutive reports | Use [inclusive starts and exclusive ends](#consecutive-intervals-and-time-boundaries-ref) in each query |
| Include records arriving exactly at either endpoint | Set the arrival time range with [DURATION](#original-85-select-time-data) |
| Give a consistent order to rows with equal times | Sort by arrival time, then event number |
| Match the current device name | Check whether a [LOOKUP join](#original-85-simple-join) excludes unregistered devices |

<a id="original-85-select-data"></a>

<a id="prepare-example-data-ref"></a>

## Prepare example data {#prepare-example-data}

```sql
CREATE LOG TABLE ch7_query (
    event_id INTEGER,
    device   VARCHAR(32),
    value    DOUBLE
);

INSERT INTO ch7_query(_arrival_time, event_id, device, value)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1, 'DEV-01', 10);
INSERT INTO ch7_query(_arrival_time, event_id, device, value)
VALUES (TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'), 2, 'DEV-01', 20);
INSERT INTO ch7_query(_arrival_time, event_id, device, value)
VALUES (TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'), 3, 'DEV-02', 30);
INSERT INTO ch7_query(_arrival_time, event_id, device, value)
VALUES (TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 4, 'DEV-02', 40);

SELECT _arrival_time, event_id, device, value
  FROM ch7_query
 ORDER BY _arrival_time, event_id;
```

Results appear in order 1, 2, 3 and 4. Rows 2 and 3 share a timestamp, so include the event number
in ORDER BY after the timestamp to fix their relative order. The example explicitly assigns this
number. LOG does not generate a unique key automatically.

<a id="consecutive-intervals-and-time-boundaries-ref"></a>

## Consecutive intervals and time boundaries {#consecutive-intervals-and-time-boundaries}

```sql
SELECT event_id, value
  FROM ch7_query
 WHERE _arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND _arrival_time <  TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;
```

Rows 1, 2, and 3 are selected. Starting the next interval at 12:00 counts row 4 only in that
interval. `BETWEEN` includes both endpoints and therefore has different semantics. Use the same
WHERE pattern when analyzing a user-defined `event_time` column.

<a id="original-85-select-time-data"></a>

<a id="duration-queries-ref"></a>

## DURATION queries {#duration-queries}

```sql
SELECT event_id FROM ch7_query
 DURATION 1 HOUR BEFORE TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;

SELECT event_id FROM ch7_query
 DURATION 1 HOUR AFTER TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;

SELECT event_id FROM ch7_query
 DURATION FROM TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;
```

| Query | Time range | Selected event_id values |
|---|---|---|
| 1 hour before 12:00 | 11:00–12:00, both endpoints included | 2, 3, 4 |
| 1 hour after 10:00 | 10:00–11:00, both endpoints included | 1, 2, 3 |
| From 10:00 to 12:00 | Both endpoints included | 1, 2, 3, 4 |

If the reference time is omitted, as in `DURATION 1 HOUR`, the current time is used. This may return
no rows for an exercise with old fixed timestamps. Place DURATION after WHERE and before GROUP BY or
ORDER BY.

DURATION applies to LOG tables and uses `_arrival_time`. Set predicates for TAG time columns or
user-defined DATETIME values with WHERE. For syntax details, see [Relative time and DURATION](/dbms/sql/relative-time/#log-duration).

<a id="scan-direction-and-sorting-ref"></a>

## Scan direction and sorting {#scan-direction-and-sorting}

In DURATION, BEFORE reads from newest to oldest and AFTER reads from oldest to newest. For FROM
… TO, the order of the two times determines the direction. The next example checks a reversed range
and identical endpoints.

```sql
SELECT event_id FROM ch7_query
 DURATION FROM TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id DESC;

SELECT event_id FROM ch7_query
 DURATION FROM TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
            TO TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;
```

The first result contains events 4, 3, 2 and 1. The second, with identical endpoints, contains
events 2 and 3. ORDER BY fixes the display order independently of scan direction.

Use ORDER BY whenever the final result order matters, including results with aggregates or joins. In
particular, do not infer which rows will be returned from LIMIT alone.

The global `TABLE_SCAN_DIRECTION` setting can affect other queries. Do not start by changing server
settings to alter display order. Check the execution plan in
[Query Tuning](/dbms/operations/tuning/performance-query-tuning/) before adjusting access paths.

<a id="original-85-simple-join"></a>

<a id="join-with-lookup-ref"></a>

## Join with LOOKUP {#join-with-lookup}

```sql
CREATE LOOKUP TABLE ch7_query_device (
    device VARCHAR(32) PRIMARY KEY,
    label  VARCHAR(64)
);
INSERT INTO ch7_query_device VALUES ('DEV-01', 'Boiler');
INSERT INTO ch7_query_device VALUES ('DEV-02', 'Pump');

SELECT q.event_id, d.label, q.value
  FROM ch7_query q
  JOIN ch7_query_device d ON q.device = d.device
 WHERE q._arrival_time >= TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND q._arrival_time <  TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY q.event_id;
```

The results are `(1, Boiler, 10)`, `(2, Boiler, 20)`, and `(3, Pump, 30)`. Because this query
combines LOG and LOOKUP, it uses a WHERE range on the LOG column instead of DURATION. This INNER
JOIN also excludes events without matching reference data.

Joining current LOOKUP values does not reconstruct a device description from the time of an event.
For historical descriptions, store the description in the event or design a separate history with
validity periods.

```sql
DROP TABLE ch7_query_device;
DROP TABLE ch7_query;
```

If the row count is unexpected, check the time boundaries and the count before the join. Add predicates
one at a time to see where rows disappear.
