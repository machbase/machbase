---
type: dbms
toc: true
title: "Pump readings before a stop with ASOF JOIN"
weight: 1
domain: "manufacturing"
description: "Find the last reading before a pump stops."
linkTitle: "Manufacturing"
---

{{< dbms_since "v9.0.0" >}} Standard

Velocity, current and temperature arrive every second. The stop event occurs at 3.5 s.
Align the records so a later sample cannot be mistaken for evidence preceding the stop.

[Manufacturing ZIP](/assets/examples/manufacturing.zip) ·
[sample.csv](/assets/examples/manufacturing/sample.csv) ·
[sample.json](/assets/examples/manufacturing/sample.json) ·
[setup.sql](/assets/examples/manufacturing/setup.sql) ·
[analysis.sql](/assets/examples/manufacturing/analysis.sql)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Select second 3. The reading rises from 2.3 to 7.8 mm/s. Set the window to 4 s for a mean of 3.65,
then 8 s for 3.25. A mean alone can hide a spike.

{{< dbms-photo "assembly" "Use a distinct equipment ID in NAME for each machine on a line." >}}

## Prepare the tables and data {#load}

In `RT_PUMP`, `NAME` identifies `PUMP_07`, `TIME` is the observation time and `VALUE` is vibration (mm/s).

The script creates `RT_PUMP`, `RT_STOP`, `RT_PUMP_CHECK`. Only the Neo automation exercise uses
`RT_PUMP_CHECK`.

Run [setup.sql](/assets/examples/manufacturing/setup.sql) once in an **empty practice database** from
the [quick start](/dbms/getting-started/quick-start/). If you loaded the same database in Neo, go
straight to [verification](#verify). The main table definition below is already in the setup file.

[schema.sql](/assets/examples/manufacturing/schema.sql) · Main table excerpt

```sql
CREATE TAG TABLE RT_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    AMPS DOUBLE,
    TEMP_C DOUBLE
);
```

### Verify the result {#verify}

Run [verify.sql](/assets/examples/manufacturing/verify.sql) for `PUMP_07`. Expect **8 rows**.
Check that **7.8** is the result for Peak vibration (mm/s).

```sql
SELECT COUNT(*) AS N, MAX(VALUE) AS METRIC FROM RT_PUMP WHERE NAME = 'PUMP_07';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_PUMP);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

The results use UTC. A SQL client set to [UTC+9](/dbms/query/time-zones/) displays
the first sample as **09:00:00**, the same instant as 00:00:00 UTC.

## Find the last sample before a stop {#analyze}

[analysis.sql](/assets/examples/manufacturing/analysis.sql)

```sql
SELECT s.STATE, TO_TIMESTAMP(s.TIME) AS EVENT_NS,
       TO_TIMESTAMP(p.TIME) AS SAMPLE_NS, p.VALUE AS MM_S, p.AMPS, p.TEMP_C
FROM RT_STOP s ASOF JOIN RT_PUMP p
ON s.NAME = p.NAME TOLERANCE 1s
ORDER BY s.TIME;
```

| STATE | EVENT_NS | SAMPLE_NS | MM_S | AMPS | TEMP_C |
|---|---|---|---|---|---|
| STOP | 1767225603500000000 | 1767225603000000000 | 7.8 | 4.6 | 47 |
| RUN | 1767225607500000000 | 1767225607000000000 | 2.6 | 2.3 | 47.1 |

The STOP and RUN events in `RT_STOP` occur at 3.5 and 7.5 s. `ASOF JOIN` picks the latest sample of
the same pump at or before each event.
Within one second of STOP the match is **3 s, 7.8 mm/s, 4.6 A, 47 °C**.
The 4.1 reading at second 4 is in the future.
RUN matches 2.6 at second 7. Reduce the tolerance to `100ms` to get NULL on the right for both events.

## Compare changes and interval means {#detail}

[detail.sql](/assets/examples/manufacturing/detail.sql)

```sql
SELECT TIME, VALUE, VALUE - PREV AS DELTA
FROM (
    SELECT TIME, VALUE, LAG(VALUE) OVER (ORDER BY TIME) AS PREV
    FROM RT_PUMP WHERE NAME = 'PUMP_07'
) ORDER BY TIME;
SELECT DATE_TRUNC('second', TIME, 4) AS BUCKET,
       COUNT(*) AS N, AVG(VALUE) AS MEAN_V, MAX(VALUE) AS PEAK
FROM RT_PUMP WHERE NAME = 'PUMP_07'
GROUP BY BUCKET ORDER BY BUCKET;
```

| BUCKET | N | MEAN_V | PEAK |
|---|---|---|---|
| 00:00:00 | 4 | 3.65 | 7.8 |
| 00:00:04 | 4 | 2.85 | 4.1 |

The first difference is NULL. The rise at second 3 is 5.5 and the fall at second 4 is 3.7.
The first four seconds have a mean of 3.65 and a peak of 7.8.
The next four have a mean of 2.85 and a peak of 4.1.
The [introductory SQL exercise](/dbms/getting-started/pump/) uses the same eight readings.

## Next steps {#next}

[Build a dashboard and API in Neo](/neo/cookbook/manufacturing/#dashboard) ·
[More SQL exercises](/dbms/cookbook/)
