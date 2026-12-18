---
type: dbms-v2
toc: true
title: Find when power demand peaked
weight: 120
description: Return peak load and its timestamp together. Each reading is the average power over the minute starting at the recorded time.
nextstep: cookbook/energy-total
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "wind" "Use the same approach to find peak output for each generator. This example uses average power on a single line." >}}

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [power setup script](/assets/dbms-v2/cookbook/energy-setup.sql) once. `EDGE_POWER` records one-minute average power for LINE1 from 10:00 onward: 10, 16, 12, and 14 kW. Each timestamp marks the start of the minute.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/power-peak.sql)

```sql
SELECT name, ARG_MAX(time, value) AS peak_time, MAX(value) AS peak_kw
FROM EDGE_POWER WHERE name = 'LINE1'
GROUP BY name;
```

## Reading the result {#reading-the-result}

| Line | Start of peak interval | Average power |
|---|---|---:|
| LINE1 | 10:01 | 16 kW |

`MAX(value)` returns 16. `ARG_MAX(time, value)` returns the timestamp of the same row. A peak among one-minute averages can differ from the instantaneous peak within a minute.

## Apply this to your data {#apply-this-to-your-data}

If several readings share the maximum, decide which time to report. To see every candidate, query the original rows matching the maximum.

[ARG_MAX](/dbms-v2/sql/functions/arg-max/)

Once you finish all recipes sharing this data, [remove the power table](/assets/dbms-v2/cookbook/energy-cleanup.sql).
