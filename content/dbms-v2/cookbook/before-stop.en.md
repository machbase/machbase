---
type: dbms-v2
toc: true
title: Check the motor state just before a stop alarm
weight: 50
description: A stop alarm occurs at 21 seconds. The reading at 22 seconds is closer, but it comes after the alarm. Use ASOF to find the preceding state.
nextstep: cookbook/nearest
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [shared time series setup](/assets/dbms-v2/en/9.0/time-series-sql/setup.sql) once in an empty practice database without `TS13_` tables. Review [the readings and reference time](/dbms-v2/query/#exercise-setup). All times in seconds below are relative to that reference time.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/before-stop.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m
ON e.NAME = m.NAME TOLERANCE 5s
WHERE e.ID = 2;
```

## Reading the result {#reading-the-result}

| Event | Selected motor row | Measurement time | Value |
|---:|---:|---:|---:|
| 2 | 107 | 18s | 324 |

The latest reading at or before 21s was taken at 18s. It falls within the five-second tolerance, so the result is 324. A reading outside the tolerance leaves the right-hand value NULL.

{{< v2-lab "join" "Try another JOIN for the same event" "asof" >}}

## Apply this to your data {#apply-this-to-your-data}

To exclude readings exactly at the event time, use LT. Set the event to 10s above to see how the two joins differ.

[ASOF JOIN](/dbms-v2/query/joins/asof/)

After finishing all recipes that share this data, [remove the common time series tables](/assets/dbms-v2/en/9.0/time-series-sql/cleanup.sql).
