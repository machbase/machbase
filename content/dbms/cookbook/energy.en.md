---
type: dbms
toc: true
title: "Energy totals and meter resets"
weight: 4
domain: "energy"
description: "Calculate energy use and distinguish gaps from meter resets."
linkTitle: "Energy"
---

{{< dbms_since "v9.0.0" >}} Standard

Six readings cover seven minutes. Each has mean power (kW) for the minute starting at its timestamp,
voltage (V), current (A) and a cumulative register (kWh). Consumption for the missing minute is unknown.

[Energy ZIP](/assets/examples/energy.zip) · [sample.csv](/assets/examples/energy/sample.csv) ·
[sample.json](/assets/examples/energy/sample.json) · [setup.sql](/assets/examples/energy/setup.sql) ·
[analysis.sql](/assets/examples/energy/analysis.sql)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Select seven minutes. There is no row at 01:00 UTC, and a measured zero at 01:01.
The six observed minutes total 0.60 kWh with one missing minute.
At 01:02 check the 12 kW peak and the change in the register.

## Prepare the tables and data {#load}

In `RT_POWER`, `NAME` identifies `METER_01`, `TIME` is the observation time and `VALUE` is mean power
per minute (kW).

The script creates `RT_POWER`, `RT_POWER_CHECK`. Only the Neo automation exercise uses `RT_POWER_CHECK`.

Run [setup.sql](/assets/examples/energy/setup.sql) once in an **empty practice database** from the
[quick start](/dbms/getting-started/quick-start/). If you loaded the same database in Neo, go
straight to [verification](#verify). The main table definition below is already in the setup file.

[schema.sql](/assets/examples/energy/schema.sql) · Main table excerpt

```sql
CREATE TAG TABLE RT_POWER (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    VOLTS DOUBLE,
    AMPS DOUBLE,
    TOTAL_KWH DOUBLE
);
```

### Verify the result {#verify}

Run [verify.sql](/assets/examples/energy/verify.sql) for `METER_01`. Expect **6 rows**.
Check that **0.6** is the result for Observed energy (kWh).

```sql
SELECT COUNT(*) AS N, SUM(VALUE) / 60.0 AS METRIC FROM RT_POWER WHERE NAME = 'METER_01';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_POWER);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

The results use UTC. A SQL client set to [UTC+9](/dbms/query/time-zones/) displays
the first sample as **09:57:00**, the same instant as 00:57:00 UTC.

## Separate gaps from meter resets {#analyze}

[analysis.sql](/assets/examples/energy/analysis.sql)

```sql
SELECT TIME, VALUE AS KW, VALUE / 60.0 AS KWH, TOTAL_KWH,
       (TO_TIMESTAMP(TIME) - TO_TIMESTAMP(PREV_TIME)) / 1000000000 AS GAP_S,
       CASE WHEN TOTAL_KWH < PREV_TOTAL THEN 1 ELSE 0 END AS RESET_FLAG
FROM (
    SELECT TIME, VALUE, TOTAL_KWH,
           LAG(TIME) OVER (ORDER BY TIME) AS PREV_TIME,
           LAG(TOTAL_KWH) OVER (ORDER BY TIME) AS PREV_TOTAL
    FROM RT_POWER WHERE NAME = 'METER_01'
)
ORDER BY TIME;
```

| TIME | KW | KWH | TOTAL_KWH | GAP_S | RESET_FLAG |
|---|---|---|---|---|---|
| 00:57:00 | 3 | 0.05 | 40.05 | NULL | 0 |
| 00:58:00 | 6 | 0.1 | 40.15 | 60 | 0 |
| 00:59:00 | 9 | 0.15 | 40.3 | 60 | 0 |
| 01:01:00 | 0 | 0 | 40.38 | 120 | 0 |
| 01:02:00 | 12 | 0.2 | 0.2 | 60 | 1 |
| 01:03:00 | 6 | 0.1 | 0.3 | 60 | 0 |

At 3 kW for one minute the energy is `3 × 1/60 = 0.05 kWh`. The interval from 00:59 to 01:01 is 120
seconds. Do not extend the 9 kW reading over both minutes.
Include the **0 kW** sample at 01:01 in averages. At 01:02 `TOTAL_KWH` falls from 40.38 to 0.20.
Here the meter was reset. With real data, check for replacement or reverse flow before differencing
the counter.

## Hourly and daily energy and peak time {#detail}

[detail.sql](/assets/examples/energy/detail.sql)

```sql
SELECT DATE_TRUNC('hour', TIME) AS HOUR_AT,
       SUM(VALUE) / 60.0 AS KWH, MAX(VALUE) AS PEAK_KW
FROM RT_POWER WHERE NAME = 'METER_01'
GROUP BY HOUR_AT ORDER BY HOUR_AT;

SELECT DATE_TRUNC('day', TIME) AS DAY_AT, SUM(VALUE) / 60.0 AS KWH,
       COUNT(*) AS OBSERVED_MINUTES
FROM RT_POWER WHERE NAME = 'METER_01'
GROUP BY DAY_AT ORDER BY DAY_AT;

SELECT TIME, VALUE FROM RT_POWER WHERE NAME = 'METER_01'
ORDER BY VALUE DESC, TIME LIMIT 1;
```

| HOUR_AT | KWH | PEAK_KW |
|---|---|---|
| 00:00:00 | 0.3 | 9 |
| 01:00:00 | 0.3 | 12 |

The two UTC hours each contain 0.30 kWh of observed energy and peaks of 9 and 12 kW respectively.
Keep the count of six observed minutes next to the daily total.
Day boundaries depend on the time zone. The interactive windows start at the first reading, while SQL
hours start on the hour.

## Optional two-minute rollup {#rollup}

[rollup.sql](/assets/examples/energy/rollup.sql) · Run once in a practice database without a rollup of
this name. Create one-minute summaries, then query two-minute intervals.

```sql
CREATE ROLLUP RT_POWER_MIN ON RT_POWER(VALUE) INTERVAL 1 MIN;
ALTER ROLLUP RT_POWER_MIN FORCE;
SELECT NAME, ROLLUP('min', 2, TIME) AS BUCKET, COUNT(VALUE) AS N, AVG(VALUE) AS MEAN_KW
FROM RT_POWER GROUP BY NAME, BUCKET ORDER BY BUCKET;
```

The buckets at 00:56, 00:58, 01:00 and 01:02 UTC have counts of 1, 2, 1 and 2 and means of 3, 7.5, 0
and 9 kW. The first bucket starts before collection. The third contains a gap.
To remove only this exercise rollup afterwards, run `DROP ROLLUP RT_POWER_MIN;`.

## Next steps {#next}

[Build a dashboard and API in Neo](/neo/cookbook/energy/#dashboard) · [More SQL exercises](/dbms/cookbook/)
