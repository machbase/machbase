---
type: dbms
toc: true
title: "Vehicle stops and average speed with LEAD"
weight: 5
domain: "mobility"
description: "Locate stops and hard braking along a GPS track."
linkTitle: "Mobility & logistics"
---

{{< dbms_since "v9.0.0" >}} Standard

The simulated delivery van reports position, speed (km/h), acceleration (m/s²), yaw rate (°/s) and
odometer (m) every 10 seconds. Assume each speed holds until the next reading.

[Mobility & logistics ZIP](/assets/examples/mobility.zip) ·
[sample.csv](/assets/examples/mobility/sample.csv) ·
[sample.json](/assets/examples/mobility/sample.json) ·
[setup.sql](/assets/examples/mobility/setup.sql) · [analysis.sql](/assets/examples/mobility/analysis.sql)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Play the sequence and scrub to second 40 to see 18 km/h and −3.5 m/s².
At seconds 50 and 60 the speed is zero and the marker stays put.
At second 80 the odometer reads 550 m. Playback is accelerated.

## Prepare the tables and data {#load}

In `RT_TRIP`, `NAME` identifies `VAN_01`, `TIME` is the observation time and `VALUE` is speed (km/h).

The script creates `RT_TRIP`, `RT_TRIP_CHECK`. Only the Neo automation exercise uses `RT_TRIP_CHECK`.

Run [setup.sql](/assets/examples/mobility/setup.sql) once in an **empty practice database** from the
[quick start](/dbms/getting-started/quick-start/). If you loaded the same database in Neo, go
straight to [verification](#verify). The main table definition below is already in the setup file.

[schema.sql](/assets/examples/mobility/schema.sql) · Main table excerpt

```sql
CREATE TAG TABLE RT_TRIP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    LAT DOUBLE,
    LON DOUBLE,
    ACCEL DOUBLE,
    YAW_RATE DOUBLE,
    ODO_M DOUBLE
);
```

### Verify the result {#verify}

Run [verify.sql](/assets/examples/mobility/verify.sql) for `VAN_01`. Expect **9 rows**.
Check that **550** is the result for Trip distance (m).

```sql
SELECT COUNT(*) AS N, MAX(ODO_M) - MIN(ODO_M) AS METRIC FROM RT_TRIP WHERE NAME = 'VAN_01';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_TRIP);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

The results use UTC. A SQL client set to [UTC+9](/dbms/query/time-zones/) displays
the first sample as **09:00:00**, the same instant as 00:00:00 UTC.

## Compute stopped time and average speed {#analyze}

[analysis.sql](/assets/examples/mobility/analysis.sql)

```sql
SELECT SUM(DT) AS TOTAL_S,
       SUM(CASE WHEN VALUE = 0 THEN DT ELSE 0 END) AS STOP_S,
       SUM(CASE WHEN VALUE > 0 THEN DT ELSE 0 END) AS MOVE_S,
       MAX(ODO_M) - MIN(ODO_M) AS DIST_M,
       (MAX(ODO_M) - MIN(ODO_M)) * 3.6 / SUM(DT) AS AVG_KMH
FROM (
    SELECT VALUE, ODO_M,
           (TO_TIMESTAMP(T2) - TO_TIMESTAMP(TIME)) / 1000000000 AS DT
    FROM (
        SELECT TIME, VALUE, ODO_M, LEAD(TIME) OVER (ORDER BY TIME) AS T2
        FROM RT_TRIP WHERE NAME = 'VAN_01'
    )
);
```

| TOTAL_S | STOP_S | MOVE_S | DIST_M | AVG_KMH |
|---|---|---|---|---|
| 80 | 30 | 50 | 550 | 24.75 |

Use `LEAD` to get the next time and subtract the current one. Nine points define eight intervals.
The stops from 0 to 10 s and from 50 to 70 s total **30 seconds**.
The zero at second 80 has no following reading, so adds no time.
The van moved for 50 of 80 seconds. Overall speed is `550 m ÷ 80 s × 3.6 = 24.75 km/h`.
Split the trip if the odometer resets.

## Locate acceleration, braking and turns {#detail}

[detail.sql](/assets/examples/mobility/detail.sql)

```sql
SELECT TIME, LAT, LON, VALUE AS KMH,
       CASE WHEN ACCEL >= 3 THEN 1 ELSE 0 END AS FAST_START,
       CASE WHEN ACCEL <= -3 THEN 1 ELSE 0 END AS HARD_BRAKE,
       CASE WHEN ABS(YAW_RATE) >= 25 THEN 1 ELSE 0 END AS SHARP_TURN
FROM RT_TRIP WHERE NAME = 'VAN_01'
  AND (ABS(ACCEL) >= 3 OR ABS(YAW_RATE) >= 25) ORDER BY TIME;
```

| TIME | LAT | LON | KMH | FAST_START | HARD_BRAKE | SHARP_TURN |
|---|---|---|---|---|---|---|
| 00:00:10 | 37.5 | 127.01 | 36 | 1 | 0 | 0 |
| 00:00:30 | 37.50135 | 127.01113 | 54 | 0 | 0 | 1 |
| 00:00:40 | 37.5027 | 127.01113 | 18 | 0 | 1 | 0 |
| 00:01:10 | 37.50315 | 127.01113 | 36 | 1 | 0 | 1 |
| 00:01:20 | 37.50315 | 127.01226 | 0 | 0 | 1 | 0 |

For this exercise, flag acceleration at or above 3 m/s² (10 and 70 s), braking at or below −3 m/s² (40
and 80 s) and absolute yaw rate of at least 25 °/s (30 and 70 s).
At 70 s two conditions hold, giving six flags at five timestamps. Acceleration is a separate sensor reading.

## Next steps {#next}

[Build a dashboard and API in Neo](/neo/cookbook/mobility/#dashboard) ·
[More SQL exercises](/dbms/cookbook/)
