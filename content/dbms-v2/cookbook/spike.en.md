---
type: dbms-v2
toc: true
title: Find sensors with large changes
weight: 30
description: Flag readings that rise or fall by at least 5°C in one step. This is an example threshold. Actual alarm levels depend on the equipment.
nextstep: cookbook/averages
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "foundry" "The same temperature change can mean different things at different production stages. Find the change first, then compare it with the machine state." >}}

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [motor setup SQL](/assets/dbms-v2/cookbook/motors-setup.sql) once in an empty practice database. It inserts three temperatures for M1 (25, 27, 36°C) and two for M2 (80, 85°C) into `EDGE_MOTOR`. Skip setup for other recipes that use this table.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/spike.sql)

```sql
SELECT name, time, delta
FROM (
    SELECT name, time,
           value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
    FROM EDGE_MOTOR
) D
WHERE ABS(delta) >= 5
ORDER BY time;
```

## Reading the result {#reading-the-result}

| Motor | Timestamps | Change |
|---|---|---:|
| M2 | 10:00:14 | 5 |
| M1 | 10:00:20 | 9 |

`ABS` includes a drop of the same magnitude. `>=` includes exactly 5. The first row for each motor has a NULL change in the inner SELECT and fails the filter.

## Apply this to your data {#apply-this-to-your-data}

Before adjusting the threshold, check for gaps and compare sampling intervals. Applying one threshold to changes over ten seconds and over an hour can be misleading.

[ABS and changes](/dbms-v2/sql/functions/abs/)

After finishing all recipes that share this data, [remove the motor table](/assets/dbms-v2/cookbook/motors-cleanup.sql).
