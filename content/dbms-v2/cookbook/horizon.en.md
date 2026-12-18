---
type: dbms-v2
toc: true
title: Compare evenly spaced times around an alarm
weight: 100
description: For event 2, compare the most recent reading available one minute before, at the event, and one minute after.
nextstep: cookbook/downsample
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [shared time series setup](/assets/dbms-v2/en/9.0/time-series-sql/setup.sql) once in an empty practice database without `TS13_` tables. Review [the readings and reference time](/dbms-v2/query/#exercise-setup). All times in seconds below are relative to that reference time.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/horizon.sql)

```sql
SELECT e.ID, h.offset, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m
ON e.NAME = m.NAME LIST(-1m,0,1m) AS h
WHERE e.ID = 2 ORDER BY h.offset;
```

## Reading the result {#reading-the-result}

`h.offset` is in nanoseconds. For example, 60,000,000,000 is one minute. The table shows the offset in minutes and adds it to the 21s event time to get each target time.

| Offset | Target time | Selected motor ID | Value |
|---|---:|---:|---:|
| −1 min | −39s | NULL | NULL |
| Now | 21s | 107 | 324 |
| +1 min | 81s | 118 | 2,500 |

Each event creates three target times. For each one, the query selects the latest reading at or before it. At 81s, the last available reading is still the value recorded at 50s.

{{< v2-lab "join" "Try another JOIN for the same event" "horizon" >}}

## Apply this to your data {#apply-this-to-your-data}

Distinguish the query offset from the age of the reading. Include the original measurement time so delayed data does not appear current.

[HORIZON JOIN](/dbms-v2/query/joins/horizon/)

After finishing all recipes that share this data, [remove the common time series tables](/assets/dbms-v2/en/9.0/time-series-sql/cleanup.sql).
