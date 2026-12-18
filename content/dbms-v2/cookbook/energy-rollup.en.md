---
type: dbms-v2
toc: true
title: Use ROLLUP for recurring power reports
weight: 140
description: A dashboard repeatedly shows power in two-minute intervals from measurements taken every minute. Keep the original readings and use interval statistics for the display.
nextstep: cookbook/building
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "rollup" >}}

The diagram shows intervals with different sample counts. Start by checking the simpler case of two readings per interval below.

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [power setup script](/assets/dbms-v2/cookbook/energy-setup.sql) once. `EDGE_POWER` records one-minute average power for LINE1 from 10:00 onward: 10, 16, 12, and 14 kW. Each timestamp marks the start of the minute.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/energy-rollup.sql)

```sql
CREATE ROLLUP EDGE_RU ON EDGE_POWER(value) INTERVAL 1 MIN;
ALTER ROLLUP EDGE_RU FORCE;
SELECT name, ROLLUP('min', 2, time) AS bucket, COUNT(value) AS n,
       AVG(value) AS mean_kw
FROM EDGE_POWER
GROUP BY name, bucket
ORDER BY name, bucket;
```

## Reading the result {#reading-the-result}

| Interval start | Non-NULL power readings | Mean (kW) |
|---|---:|---:|
| 10:00 | 2 | 13 |
| 10:02 | 2 | 13 |

`COUNT(value)` excludes NULLs. All four readings in this exercise have values. The first two readings, 10 and 16 at 10:00 and 10:01, average 13. The next two, 12 and 14, also average 13. The peaks differ, so check the maxima or the original readings when peak demand matters.

## Apply this to your data {#apply-this-to-your-data}

If no results appear, check aggregation progress first. For cleanup, [drop `EDGE_RU` first](/assets/dbms-v2/cookbook/rollup-cleanup.sql) and then remove the source table `EDGE_POWER`.

[Query ROLLUP data](/dbms-v2/tables/rollup/query-syntax-rollup/)

Once you finish all recipes sharing this data, [remove the power table](/assets/dbms-v2/cookbook/energy-cleanup.sql).
