---
type: dbms-v2
toc: true
title: Calculate temperature changes on a production line
weight: 20
description: The current temperature alone cannot tell you whether a change was abrupt. Subtract the previous reading for each motor.
nextstep: cookbook/spike
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [motor setup SQL](/assets/dbms-v2/cookbook/motors-setup.sql) once in an empty practice database. It inserts three temperatures for M1 (25, 27, 36°C) and two for M2 (80, 85°C) into `EDGE_MOTOR`. Skip setup for other recipes that use this table.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/temperature-delta.sql)

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM EDGE_MOTOR ORDER BY name, time;
```

## Reading the result {#reading-the-result}

| Motor | Measured at | Temperature | Change |
|---|---|---:|---:|
| M1 | 10:00:00 | 25 | NULL |
| M1 | 10:00:10 | 27 | +2 |
| M1 | 10:00:20 | 36 | +9 |
| M2 | 10:00:04 | 80 | NULL |
| M2 | 10:00:14 | 85 | +5 |

Compare M1’s 27°C with M1’s earlier 25°C. Without partitioning by motor, the previous row would contain the other motor’s 80°C reading at 4s.

## Apply this to your data {#apply-this-to-your-data}

The first row per motor has no predecessor and the change is NULL. If you need a predecessor just outside the requested range, widen the inner query and restrict the display period in the outer query.

[Use LAG in arithmetic](/dbms-v2/sql/syntax/window-function-over-syntax/#window-expressions)

After finishing all recipes that share this data, [remove the motor table](/assets/dbms-v2/cookbook/motors-cleanup.sql).
