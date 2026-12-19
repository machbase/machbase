---
type: dbms
toc: true
title: "Align robot joint and force readings"
weight: 6
domain: "robotics"
description: "Align joint signals and replay two robot cycles."
linkTitle: "Robotics & physical AI"
---

{{< dbms_since "v9.0.0" >}} Standard

Replay two four-second cycles. Joint angles J1 and J2 (°), angular velocity (°/s) and torque (N·m)
arrive every second. Force (N) arrives twice per second. Keep the cycle and step IDs so matching
motions can be compared.

[Robotics & physical AI ZIP](/assets/examples/robotics.zip) ·
[sample.csv](/assets/examples/robotics/sample.csv) ·
[sample.json](/assets/examples/robotics/sample.json) ·
[setup.sql](/assets/examples/robotics/setup.sql) · [analysis.sql](/assets/examples/robotics/analysis.sql)

If your browser displays a file as text, extract the ZIP instead. All sample times are on 2026-01-01 UTC.

## Explore the sample {#sample}

{{< sector-lab >}}

Play the sequence and compare seconds 2 and 6. At step 2 J1 changes from 60° to 85°.
Switch to J2 to see 50° and 65°. Torque doubles from 3 to 6 N·m.
The drawing uses a planar arm with relative joint angles.

## Prepare the tables and data {#load}

In `RT_ARM`, `NAME` identifies `ARM_01`, `TIME` is the observation time and `VALUE` is joint j1 angle (°).

The script creates `RT_ARM`, `RT_FORCE`, `RT_POSE`, `RT_ARM_CHECK`.
Only the Neo automation exercise uses `RT_ARM_CHECK`.

Run [setup.sql](/assets/examples/robotics/setup.sql) once in an **empty practice database** from the
[quick start](/dbms/getting-started/quick-start/). If you loaded the same database in Neo, go
straight to [verification](#verify). The main table definition below is already in the setup file.

[schema.sql](/assets/examples/robotics/schema.sql) · Main table excerpt

```sql
CREATE TAG TABLE RT_ARM (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    J2 DOUBLE,
    SPEED_DPS DOUBLE,
    TORQUE_NM DOUBLE,
    CYCLE_ID INTEGER,
    STEP_ID INTEGER
);
```

### Verify the result {#verify}

Run [verify.sql](/assets/examples/robotics/verify.sql) for `ARM_01`. Expect **8 rows**.
Check that **6** is the result for Peak torque (N·m).

```sql
SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01';
```

If data has yet to appear, run `EXEC TABLE_FLUSH(RT_ARM);` and query again.
If the count is too high, check for repeated loads and retry in a fresh practice database using one method.

The results use UTC. A SQL client set to [UTC+9](/dbms/query/time-zones/) displays
the first sample as **09:00:00**, the same instant as 00:00:00 UTC.

## Align force and joint readings {#analyze}

[analysis.sql](/assets/examples/robotics/analysis.sql)

```sql
SELECT a.CYCLE_ID, a.STEP_ID, a.VALUE AS J1, a.J2, a.TORQUE_NM,
       f.VALUE AS FORCE_N, TO_TIMESTAMP(f.TIME) AS FORCE_NS
FROM RT_ARM a ASOF JOIN RT_FORCE f
ON a.NAME = f.NAME TOLERANCE 500ms
ORDER BY a.TIME;
```

These are the two rows for step 2.

| CYCLE_ID | STEP_ID | J1 | J2 | TORQUE_NM | FORCE_N | FORCE_NS |
|---|---|---|---|---|---|---|
| 1 | 2 | 60 | 50 | 3 | 6 | 1767225602000000000 |
| 2 | 2 | 85 | 65 | 6 | 11 | 1767225606000000000 |

Place eight joint samples on the left and match 16 force samples.
`ASOF JOIN` chooses the latest force from the same arm at the current instant or within the preceding
500 ms.
At step 2 the first cycle gives **60°, 50°, 3 N·m, 6 N** and the second gives **85°, 65°, 6 N·m, 11 N**.
The 9 N reading at 6.5 s follows the motion at 6 s. Check clock alignment when devices use different clocks.

## Compare cycles and read angle arrays {#detail}

[detail.sql](/assets/examples/robotics/detail.sql)

```sql
SELECT STEP_ID, MAX(CASE WHEN CYCLE_ID = 1 THEN VALUE END) AS BASE_J1,
       MAX(CASE WHEN CYCLE_ID = 2 THEN VALUE END) AS TEST_J1,
       MAX(CASE WHEN CYCLE_ID = 2 THEN TORQUE_NM END) AS TEST_NM
FROM RT_ARM WHERE NAME = 'ARM_01'
GROUP BY STEP_ID ORDER BY STEP_ID;

SELECT TS, ANGLES[0] AS J1, ANGLES[1] AS J2
FROM RT_POSE ORDER BY TS;
```

| STEP_ID | BASE_J1 | TEST_J1 | TEST_NM |
|---|---|---|---|
| 0 | 0 | 0 | 1 |
| 1 | 30 | 30 | 2 |
| 2 | 60 | 85 | 6 |
| 3 | 20 | 20 | 2 |

There is one row per cycle and step. Under this condition `MAX(CASE …)` places the cycles side by
side. Only step 2 differs in J1, by 25°.
For a complete pose, read the two angles stored as `DOUBLE[2]` in `RT_POSE` using `ANGLES[0]` and
`ANGLES[1]`. The log column `TS` is the measurement time.

## Next steps {#next}

[Build a dashboard and API in Neo](/neo/cookbook/robotics/#dashboard) ·
[More SQL exercises](/dbms/cookbook/)
