---
type: dbms-v2
toc: true
title: Smooth temperature readings with a two-point moving average
weight: 40
description: Compare a sudden temperature rise on motor M1 with the average of its two most recent readings.
nextstep: cookbook/before-stop
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [motor setup SQL](/assets/dbms-v2/cookbook/motors-setup.sql) once in an empty practice database. It inserts three temperatures for M1 (25, 27, 36°C) and two for M2 (80, 85°C) into `EDGE_MOTOR`. Skip setup for other recipes that use this table.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/averages.sql)

```sql
SELECT name, time, value,
       AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_avg
FROM EDGE_MOTOR
WHERE name = 'M1' ORDER BY time;
```

## Reading the result {#reading-the-result}

| Timestamps | Reading | Values included in the mean | Moving average |
|---|---:|---|---:|
| 10:00:00 | 25 | 25 | 25 |
| 10:00:10 | 27 | 25, 27 | 26 |
| 10:00:20 | 36 | 27, 36 | 31.5 |

The first reading has no predecessor, so the average uses one value. The first value, 25, leaves the frame at the third row.

## Apply this to your data {#apply-this-to-your-data}

A moving average can understate a brief spike. Check raw readings as well when investigating alarms. To select readings within a time interval, consider WINDOW JOIN.

[Adjust the ROWS frame](/dbms-v2/query/rows/)

After finishing all recipes that share this data, [remove the motor table](/assets/dbms-v2/cookbook/motors-cleanup.sql).
