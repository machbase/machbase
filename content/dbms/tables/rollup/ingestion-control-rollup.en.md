---
type: dbms
title: Control ROLLUP execution and check progress
weight: 90
toc: true
description: Find out what STOP, START, WAKEUP, and FORCE complete and interpret V$ROLLUP and SHOW ROLLUPGAP.
nextstep: tables/rollup/rollup-rebuild
aliases:
  - /dbms/tag-rollup-usage/ingestion-control-rollup/
  - /dbms/tag-rollup-usage/state-check-rollup/
  - /dbms/tag-rollup-usage/operational-notes-rollup/
  - /dbms-9.0/tag-rollup-usage/ingestion-control-rollup/
  - /dbms-9.0/tag-rollup-usage/state-check-rollup/
  - /dbms-9.0/tag-rollup-usage/operational-notes-rollup/
---

{{< dbms_since >}}

A report stays the same even though the source contains a fresh reading. The checks differ depending
on whether new input is waiting for aggregation or a historical value has been corrected after
aggregation.

| Symptom | Check next |
|---|---|
| New input is missing from the aggregate | Check `ENABLED` and the processing position in [V$ROLLUP](#state-status-rollup-wakeup-interval-vrollup) |
| Start the job promptly | Request `WAKEUP`. To wait for completion, see `FORCE`. |
| The lower level is current but a higher level lags | Process from lower to higher levels and check GAP at every stage |
| GAP is 0 but an earlier correction is missing | Verify the source is retained and [ROLLUP_REBUILD](/dbms/tables/rollup/rollup-rebuild/) is supported |

<a id="ingestion-start-stop-immediate-collect-rollup"></a>

## Job state and processing completion {#job-state-and-processing-completion}

ROLLUP starts automatically at creation. Repeating START immediately or stopping an already stopped
job can cause a state error. This exercise separates states in the sequence create → STOP → insert →
START → WAKEUP → FORCE.

```sql
CREATE TAG TABLE ch6_control (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_control_ru ON ch6_control(value)
  INTERVAL 1 MIN WAKEUP INTERVAL 10 SEC;
ALTER ROLLUP ch6_control_ru STOP;
INSERT INTO ch6_control VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_control VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_control VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_control VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_control);

SELECT DISTINCT ROLLUP_NAME, ENABLED, INTERVAL_TIME, WAKEUP_INTERVAL
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CONTROL_RU';

ALTER ROLLUP ch6_control_ru START;
ALTER ROLLUP ch6_control_ru WAKEUP;
ALTER ROLLUP ch6_control_ru FORCE;

SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_control WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

While stopped, ENABLED is 0, INTERVAL_TIME is 60000 ms, and WAKEUP_INTERVAL is 10000 ms. The final
query returns TEMP_01 averages of 15 at 00:00 and 30 at 00:01.

| Command | Purpose | Completion meaning |
|---|---|---|
| STOP | Stop the job | Unprocessed input remains |
| START | Resume a stopped job | Continue from the processing position |
| WAKEUP | Wake the job | Does not wait for processing completion |
| FORCE | Wait for the job to catch up to the target source range | Does not recalculate historical corrections or complete future input |
| ROLLUP_REBUILD | Recalculate historical buckets for supported targets | Rebuild aggregates after source corrections |

Instead of SQL ALTER, you can use named `EXEC ROLLUP_START(name)`, `ROLLUP_STOP(name)`, and
`ROLLUP_FORCE(name)` calls. Do not execute the same transition consecutively using both forms.
Distinguish unnamed bulk control from control of a specific job.

## WAKEUP INTERVAL {#wakeup-interval}

If omitted, WAKEUP INTERVAL equals the creation INTERVAL. It must be positive, no greater than the
aggregation interval, and divide that interval exactly. More frequent wakeups can reduce lag but
increase processing load.

```sql
ALTER ROLLUP ch6_control_ru SET WAKEUP INTERVAL 5 SEC;
SELECT DISTINCT ROLLUP_NAME, INTERVAL_TIME, WAKEUP_INTERVAL
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CONTROL_RU';
```

`WAKEUP_INTERVAL` changes to 5000 ms. The next statement sets 7 seconds, which does not divide
60 seconds evenly, so it raises `ERR-02688`. Run it separately only to inspect the error. The interval
remains at the previously set 5 seconds after the failure.

```sql
ALTER ROLLUP ch6_control_ru SET WAKEUP INTERVAL 7 SEC;
```

<a id="state-status-rollup-wakeup-interval-vrollup"></a>

## Read V$ROLLUP {#read-v-rollup}

| Column | Meaning |
|---|---|
| ROLLUP_NAME | Job name used for control |
| ROLLUP_TABLE | Aggregate destination table. For a custom ROLLUP, the user-specified destination TAG table. |
| SOURCE_TABLE, ROOT_TABLE | Direct source and original table used to identify the job |
| COLUMN_NAME | Column targeted by regular or path-based aggregation |
| INTERVAL_TIME, WAKEUP_INTERVAL | Creation and wakeup intervals in milliseconds |
| LAST_WAKEUP_TIME, NEXT_WAKEUP_TIME | Previous wakeup and next scheduled wakeup |
| EXT_TYPE | 0 regular, 1 extended, 2 Custom |
| PREDICATE | Regular predicate or Custom SELECT body |
| ENABLED | Whether the job is enabled |
| RUN_STATE | `I` initial, `S` waiting, `R` processing |
| END_RID | Source processing position |
| LAST_ELAPSED_MSEC | Previous processing time in ms |
| DATABASE_NAME, USER_ID | Database and owner identifiers |

```sql
SELECT ROLLUP_NAME, ROLLUP_TABLE, SOURCE_TABLE, ROOT_TABLE,
       INTERVAL_TIME, WAKEUP_INTERVAL, LAST_WAKEUP_TIME, NEXT_WAKEUP_TIME,
       ENABLED, RUN_STATE, LAST_ELAPSED_MSEC
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CONTROL_RU'
 ORDER BY ROLLUP_NAME;
```

`V$ROLLUP` can show multiple rows for one job name. Compare the source and processing position.
The commands below are for machsql only. Do not submit them through a regular SDK SQL API.

```text
SHOW ROLLUPGAP;
```

GAP measures the difference between the source RID and the RID processed by ROLLUP. It does not
measure elapsed time. Check every level and relevant node alongside it. Even gap=0 cannot confirm
that a correction to an already aggregated row has propagated. During continuous ingestion the
value changes with observation time. Pause input for a reproducible comparison in this exercise.

If retention deletes source data while a job is stopped, START cannot restore it. Run FORCE from
lower to upper levels. On failure, check the first error, state, and source accessibility.

## Clean up {#clean-up}

```sql
DROP ROLLUP ch6_control_ru;
DROP TABLE ch6_control;
```

For arguments and execution conditions, see the [EXEC reference](/dbms/sql/syntax/execute-procedure-syntax/)
and [ROLLUP troubleshooting](/dbms/troubleshooting/rollup/).
