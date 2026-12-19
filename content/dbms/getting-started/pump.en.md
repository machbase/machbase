---
type: dbms
title: "Pump vibration changes and interval statistics"
weight: 35
toc: true
description: "Load eight samples and compare changes, four-second means and peaks."
---

{{< dbms_since "v9.0.0" >}}

Run this exercise on a **standalone server**. [Install the DBMS](/dbms/operations/install/) and
[connect to your test database](/dbms/getting-started/quick-start/#connect). Neo is optional.
Compute changes and interval statistics for vibration velocity sampled once per second.

## 1. Model a reading {#model}

| Column | Store | Reason |
|---|---|---|
| NAME | `PUMP_07` | Repeat the equipment tag for successive readings. |
| TIME | `DATETIME BASETIME` | Select ranges by sensor measurement time. |
| VALUE | `DOUBLE SUMMARIZED` | Store fractional vibration velocities in mm/s. |

Use a [TAG table](/dbms/tables/tag/) for measurements and a [LOG table](/dbms/tables/log/) for stop events.
The [source CSV](/assets/industrial/pump.csv) uses Unix milliseconds. The SQL multiplies these values by 1,000,000
to pass integer nanoseconds to [FROM_TIMESTAMP](/dbms/sql/functions/from-timestamp/).
The first row is at 2026-01-01 00:00:00 UTC.

## 2. Load and count {#load}

Run the [setup SQL](/assets/industrial/pump.sql) or the following example once in an empty test database.
If `EDGE_PUMP` exists, check its schema and tags. If you completed [Neo ingestion](/neo/ingestion/) on the
same server, run only the final query. Use a different test database if the name is taken by another table.

```sql
CREATE TAG TABLE EDGE_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225600000000000), 2.1);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225601000000000), 2.4);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225602000000000), 2.3);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225603000000000), 7.8);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225604000000000), 4.1);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225605000000000), 2.5);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225606000000000), 2.2);
INSERT INTO EDGE_PUMP VALUES ('PUMP_07', FROM_TIMESTAMP(1767225607000000000), 2.6);
EXEC TABLE_FLUSH(EDGE_PUMP);
SELECT COUNT(*) AS N, MIN(VALUE) AS LOW_V, MAX(VALUE) AS PEAK,
       AVG(VALUE) AS MEAN_V
FROM EDGE_PUMP WHERE NAME = 'PUMP_07';
```

Expect `N=8`, `LOW_V=2.1`, `PEAK=7.8` and `MEAN_V=3.25`.
[TABLE_FLUSH](/dbms/sql/syntax/execute-procedure-syntax/#table_flush) drains the input buffer for this exercise.
For bulk ingestion, see [Append and loading methods](/dbms/ingestion/).

## 3. Compare changes with four-second aggregates {#compare}

In the [analysis SQL](/assets/industrial/pump-check.sql), the subquery uses [LAG](/dbms/sql/syntax/window-function-over-syntax/)
to retrieve the previous reading. The outer query subtracts it. The first row has no predecessor, so `DELTA` is NULL.

```sql
SELECT TO_TIMESTAMP(TIME) AS TS_NS, VALUE,
       VALUE - PREV AS DELTA
FROM (
    SELECT TIME, VALUE, LAG(VALUE) OVER (ORDER BY TIME) AS PREV
    FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
)
ORDER BY TIME;

SELECT DATE_TRUNC('second', TIME, 4) AS BUCKET,
       COUNT(*) AS N, AVG(VALUE) AS MEAN_V, MAX(VALUE) AS PEAK
FROM EDGE_PUMP WHERE NAME = 'PUMP_07'
GROUP BY BUCKET ORDER BY BUCKET;
```

At second 3 the reading rises from 2.3 to 7.8, a **5.5 mm/s increase**. It falls to 4.1 at second 4.
Each interval includes its start and excludes its end.

| Elapsed time | Rows | Mean | Peak |
|---|---:|---:|---:|
| 0 ≤ t < 4 s | 4 | 3.65 | 7.8 |
| 4 ≤ t < 8 s | 4 | 2.85 | 4.1 |

{{< pump-signal >}}

## 4. Next steps and cleanup {#finish}

Report both mean and maximum to retain spikes. Review [ROLLUP](/dbms/tables/rollup/) for recurring aggregates
and [retention policies](/dbms/operations/admin/policy-data-retention/) for production.
After a [backup and restore](/dbms/operations/admin/backup-restore-mount/), compare the count and peak from step 2 again.

Keep the table if you plan to build a [Neo dashboard](/neo/visualization/).
If Neo runs on another server, load the setup SQL once into an empty test database there.
Use `DROP TABLE EDGE_PUMP;` only after all exercises are complete and you have confirmed it is the table you created.
