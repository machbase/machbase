---
type: dbms-v2
toc: true
title: Retrieve the latest temperature for each motor
weight: 10
description: The motors’ last readings have different timestamps. Filtering on one latest timestamp across the table would omit a motor.
nextstep: cookbook/temperature-delta
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [motor setup SQL](/assets/dbms-v2/cookbook/motors-setup.sql) once in an empty practice database. It inserts three temperatures for M1 (25, 27, 36°C) and two for M2 (80, 85°C) into `EDGE_MOTOR`. Skip setup for other recipes that use this table.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/latest.sql)

```sql
SELECT name, time, value
FROM EDGE_MOTOR
LATEST ON time PARTITION BY name
ORDER BY name;
```

## Reading the result {#reading-the-result}

| Motor | Last measurement | Temperature |
|---|---|---:|
| M1 | 10:00:20 | 36 |
| M2 | 10:00:14 | 85 |

Different timestamps are expected. M2’s last reading of 85 was not taken at 10:00:20. Display the measurement time with the temperature so operators can recognize a stale reading.

## Apply this to your data {#apply-this-to-your-data}

When multiple rows share a timestamp, first choose a [tie policy](/dbms-v2/troubleshooting/tie-conflict/).

[LATEST ON](/dbms-v2/query/latest/)

After finishing all recipes that share this data, [remove the motor table](/assets/dbms-v2/cookbook/motors-cleanup.sql).
