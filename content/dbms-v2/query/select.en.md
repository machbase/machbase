---
type: dbms-v2
toc: true
title: SELECT · Filter, aggregate, and sort rows
weight: 1
description: Read three temperatures, keep the rows you need, and compute the average and maximum.
---

{{< dbms_since >}}

Follow [Record your first sensor readings](/dbms-v2/getting-started/first-sensor/) to create `V2_TEMPS` and insert three temperatures for `motor-A`. Stay on the same connection. If you already inserted 31, 35, and 34 °C, skip the inserts. If you ran the final `DROP TABLE`, create the table and load it again. This exercise is independent of the shared `TS13_` tables.

## Filter by time range {#filter-by-time-range}

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:10')
  AND time <  TO_DATE('2026-01-01 10:00:30')
ORDER BY time;
```

Include the start time and exclude the end time. The 31 °C reading at 10:00:00 is before the start.

| Name | Timestamps | Temperature |
|---|---|---:|
| motor-A | 10:00:10 | 35 |
| motor-A | 10:00:20 | 34 |
Start the next interval at 10:00:30 to avoid counting a reading on the boundary twice.

## Summarize rows by sensor {#summarize-rows-by-sensor}

```sql
SELECT name, COUNT(*) AS n, AVG(value) AS mean_value, MAX(value) AS peak
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:10')
  AND time <  TO_DATE('2026-01-01 10:00:30')
GROUP BY name
ORDER BY name;
```

| name | n | mean_value | peak |
|---|---:|---:|---:|
| motor-A | 2 | 34.5 | 35 |

Use `GROUP BY name` to combine the two rows for the sensor into one. The average is `(35 + 34) ÷ 2 = 34.5` and the maximum is 35. `COUNT(*)` counts input rows. `AVG` and `MAX` use non-NULL readings. To keep each observation and show its group's average beside it, choose a [window function](/dbms-v2/sql/syntax/window-function-over-syntax/). For summaries over common time intervals, choose [SAMPLE BY](/dbms-v2/query/sample/).

See the [full SELECT syntax](/dbms-v2/sql/syntax/select-syntax/). The [cleanup SQL](/assets/dbms-v2/start/finish-sensor.sql) drops `V2_TEMPS`. Run it once after you finish all exercises that use the three readings.
