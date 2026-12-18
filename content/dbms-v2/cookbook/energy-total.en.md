---
type: dbms-v2
toc: true
title: Calculate cumulative energy from one-minute power averages
weight: 130
description: Power is measured in kW, energy in kWh. Convert each minute’s average power to energy and add the results.
nextstep: cookbook/energy-rollup
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "meter" "The meter shows a cumulative reading. The exercise below starts with one-minute averages and converts them to energy." >}}

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [power setup script](/assets/dbms-v2/cookbook/energy-setup.sql) once. `EDGE_POWER` records one-minute average power for LINE1 from 10:00 onward: 10, 16, 12, and 14 kW. Each timestamp marks the start of the minute.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/energy-total.sql)

```sql
SELECT time, value,
       SUM(value) OVER (ORDER BY time ROWS BETWEEN
           UNBOUNDED PRECEDING AND CURRENT ROW) / 60.0 AS kwh
FROM EDGE_POWER WHERE name = 'LINE1'
ORDER BY time;
```

## Reading the result {#reading-the-result}

| Interval start | One-minute average power (kW) | Cumulative energy through this interval (kWh) |
|---|---:|---:|
| 10:00 | 10 | 0.1667 |
| 10:01 | 16 | 0.4333 |
| 10:02 | 12 | 0.6333 |
| 10:03 | 14 | 0.8667 |

The 14 kW recorded at 10:03 is the average for the minute ending just before 10:04. The cumulative energy is (10 + 16 + 12 + 14) ÷ 60 ≈ 0.8667 kWh. Every row covers the same length of time and there are no gaps.

## Apply this to your data {#apply-this-to-your-data}

If intervals vary, multiply each value by its actual duration in hours. For a cumulative meter, use differences between readings and check whether the meter was replaced. Adding cumulative readings would double-count usage.

[Running totals](/dbms-v2/query/rows/)

Once you finish all recipes sharing this data, [remove the power table](/assets/dbms-v2/cookbook/energy-cleanup.sql).
