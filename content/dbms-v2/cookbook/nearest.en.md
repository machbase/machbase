---
type: dbms-v2
toc: true
title: Select the closest sensor reading in time
weight: 60
description: The timestamps from two collectors differ slightly. Compare the sensor states using the closest measurement, whether it came before or after the event.
nextstep: cookbook/interpolation
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [shared time series setup](/assets/dbms-v2/en/9.0/time-series-sql/setup.sql) once in an empty practice database without `TS13_` tables. Review [the readings and reference time](/dbms-v2/query/#exercise-setup). All times in seconds below are relative to that reference time.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/nearest.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m
ON e.NAME = m.NAME TOLERANCE 5s
WHERE e.ID = 2;
```

## Reading the result {#reading-the-result}

| Event time | Previous reading | Next reading | Selected row and value |
|---|---|---|---|
| 21s | 18s, 3s before | 22s, 1s after | ID 108, value 484 |

Without an exact time match, select the closest reading within five seconds on either side. If there is no candidate, the right-side value is NULL. No interpolation takes place.

{{< v2-lab "join" "Try another JOIN for the same event" "nearest" >}}

## Apply this to your data {#apply-this-to-your-data}

If you need to exclude later readings from an incident investigation, use [the preceding state](/dbms-v2/cookbook/before-stop/).

[NEAREST JOIN](/dbms-v2/query/joins/nearest/)

After finishing all recipes that share this data, [remove the common time series tables](/assets/dbms-v2/en/9.0/time-series-sql/cleanup.sql).
