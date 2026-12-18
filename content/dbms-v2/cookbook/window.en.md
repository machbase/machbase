---
type: dbms-v2
toc: true
title: Average the minute before an equipment alarm
weight: 90
description: Define a time window for each event to calculate the average and count over the preceding minute.
nextstep: cookbook/horizon
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [shared time series setup](/assets/dbms-v2/en/9.0/time-series-sql/setup.sql) once in an empty practice database without `TS13_` tables. Review [the readings and reference time](/dbms-v2/query/#exercise-setup). All times in seconds below are relative to that reference time.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/window.sql)

```sql
SELECT e.ID AS event_id, COUNT(*) AS n, AVG(m.VALUE) AS mean_v
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m
ON e.NAME = m.NAME
RANGE BETWEEN 60s PRECEDING AND CURRENT ROW
WHERE e.ID = 2 ORDER BY e.ID;
```

## Reading the result {#reading-the-result}

| Event ID | Readings | Average |
|---:|---:|---:|
| 2 | 7 | About 129.143 |

The readings in the 60-second window sum to 904, including both boundaries. Divide 904 by 7 for the mean. The event window itself defines the aggregation range.

{{< v2-lab "join" "Try another JOIN for the same event" "window" >}}

## Apply this to your data {#apply-this-to-your-data}

To distinguish a NULL reading from a missing observation, compare COUNT(*) with COUNT applied to the measurement column.

[WINDOW JOIN](/dbms-v2/query/joins/window/)

After finishing all recipes that share this data, [remove the common time series tables](/assets/dbms-v2/en/9.0/time-series-sql/cleanup.sql).
