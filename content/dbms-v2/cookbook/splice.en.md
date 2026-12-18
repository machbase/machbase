---
type: dbms-v2
toc: true
title: Merge changes across two time series
weight: 80
description: Events are infrequent, while motor readings arrive more often. Follow the combined state each time either input changes.
nextstep: cookbook/window
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [shared time series setup](/assets/dbms-v2/en/9.0/time-series-sql/setup.sql) once in an empty practice database without `TS13_` tables. Review [the readings and reference time](/dbms-v2/query/#exercise-setup). All times in seconds below are relative to that reference time.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/splice.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m
ON e.NAME = m.NAME
WHERE e.ID = 2 ORDER BY m.ID;
```

## Reading the result {#reading-the-result}

The SQL returns IDs and measurements. The first column below adds context from the original records for those IDs.

| Later of the two times | Event ID | Motor ID | Measurement |
|---|---:|---:|---:|
| 21s | 2 | 107 | 324 |
| 22s | 2 | 108 | 484 |
| 24s | 2 | 109 | 576 |
| 28s | 2 | 110 | 784 |

At 21s the query carries forward the reading at 18s. Then only the motor readings change, so the same event ID appears four times.

{{< v2-lab "join" "Try another JOIN for the same event" "splice" >}}

## Apply this to your data {#apply-this-to-your-data}

These four rows do not represent four events. Count events in their source table and use the joined rows to identify intervals during which the state holds.

[SPLICE JOIN](/dbms-v2/query/joins/splice/)

After finishing all recipes that share this data, [remove the common time series tables](/assets/dbms-v2/en/9.0/time-series-sql/cleanup.sql).
