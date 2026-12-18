---
type: dbms-v2
title: "V$ROLLUP and delayed aggregation"
weight: 30
toc: true
original: /dbms/reference/system-catalog/vrollup/
description: "Compare source data, lower-level aggregates, and processing positions to distinguish a backlog from a need to recalculate corrected history."
nextstep: tables/rollup/ingestion-control-rollup
---

The live dashboard shows new temperatures, but the hourly report is empty. First identify the **source table** receiving the measurements and the **aggregation job** the report uses.

{{< dbms_since >}}

{{< v2-path "When aggregation falls behind" "Source name" "Database and owner" "Active state by job" "Progress by source" "Compare source and results" >}}

### Query by source name {#query-by-source-name}

This 9.0 example uses the table from the [aggregation control exercise](/dbms-v2/tables/rollup/ingestion-control-rollup/). It returns zero rows if you have not created the table or have already removed it. In that case, replace `CH6_CONTROL` with your actual source table name.

```sql
SELECT database_name, owner_name, rollup_name, root_table,
       source_table, rollup_table, ext_type, enabled, run_state,
       interval_time, wakeup_interval, end_rid
FROM v$rollup
ORDER BY database_name, owner_name, rollup_name, source_table;
```

```sql
SELECT database_name, rollup_name, root_table, source_table,
       ext_type, enabled, run_state, end_rid
FROM v$rollup
WHERE root_table = 'CH6_CONTROL'
ORDER BY database_name, rollup_name, source_table;
```

| Observation | Meaning and next check |
|---|---|
| Multiple rows with the same `ROLLUP_NAME` | Source partitions can have different states. Compare by `SOURCE_TABLE`. A repeated name alone does not mean there are duplicate jobs. |
| `ENABLED=0` | The job is disabled. First check whether it was stopped for maintenance. |
| `ENABLED=1`, `RUN_STATE=S` | The job may be waiting for the next cycle. Check for changes in `LAST_WAKEUP_TIME` and the processing position together. |
| New source rows are missing from the report. | See [Control and completion](/dbms-v2/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup) to check the processing position at each level. |
| Corrected historical values leave aggregates unchanged. | Older aggregates can remain unchanged even with no backlog. Check [rebuild eligibility and bucket boundaries](/dbms-v2/tables/rollup/rollup-rebuild/). |

A single query rarely shows a trend. Wait an interval and query the same source again. Also compare samples in [Check aggregates against the source](/dbms-v2/cookbook/energy-rollup/).

## Column details {#column-details}

| Column name | Type | Description |
|----------|------|------|
| `DATABASE_ID` | ULONG | Logical database identifier |
| `DATABASE_NAME` | VARCHAR | Logical database name |
| `TABLESPACE_ID` | LONG | Physical tablespace identifier |
| `ID` | INTEGER | ROLLUP job ID |
| `USER_ID` | INTEGER | Owner identifier |
| `OWNER_NAME` | VARCHAR | Owner name |
| `ROLLUP_NAME` | VARCHAR | Rollup job name |
| `ROLLUP_TABLE` | VARCHAR | Table that stores rollup results |
| `ROOT_TABLE` | VARCHAR | Name of the original TAG table at the root of the hierarchy |
| `SOURCE_TABLE` | VARCHAR | Direct input to this job, such as a TAG partition or a lower-level ROLLUP |
| `EXT_TYPE` | UINTEGER | 0 for basic, 1 for EXTENSION, 2 for Custom |
| `PREDICATE` | VARCHAR | Filter for a conditional ROLLUP or SELECT text for a Custom ROLLUP |
| `END_RID` | LONG | Position already processed in this source. It is neither a timestamp nor a wait in seconds. |
| `COLUMN_NAME` | VARCHAR | Column to aggregate |
| `INTERVAL_TIME` | ULONG | Data aggregation interval in milliseconds |
| `WAKEUP_INTERVAL` | ULONG | Rollup job execution interval in milliseconds |
| `LAST_WAKEUP_TIME` | DATETIME | Time the job last woke up |
| `NEXT_WAKEUP_TIME` | DATETIME | Next scheduled run |
| `ENABLED` | INTEGER | Enabled flag (1 enabled, 0 disabled) |
| `LAST_ELAPSED_MSEC` | DOUBLE | Duration of the previous execution in milliseconds |
| `RUN_STATE` | VARCHAR | Thread state (I initializing, S sleeping, R running) |

For example, `INTERVAL_TIME=60000` and `WAKEUP_INTERVAL=10000` configure the job to process one-minute aggregates every 10 seconds. They do not produce one result row every 10 seconds. See [Compare three intervals](/dbms-v2/tables/rollup/#three-intervals-to-distinguish) for the query interval as well.

## RUN_STATE values {#run-state-values}

| Value | Description |
|----|------|
| `I` | Initializing |
| `S` | Sleeping until the next execution |
| `R` | Currently running |

## SQL examples {#sql-examples}

```sql
-- Check all rollup job statuses
SELECT rollup_name, rollup_table, source_table, column_name,
       interval_time, wakeup_interval, enabled, last_elapsed_msec, run_state
  FROM v$rollup
 ORDER BY rollup_table;

-- Check the most recent execution timestamp
SELECT rollup_name, rollup_table, last_wakeup_time, last_elapsed_msec, run_state
  FROM v$rollup;

-- Check disabled rollups
SELECT rollup_name, rollup_table, source_table, enabled
  FROM v$rollup
 WHERE enabled = 0;

-- Check long-running rollups
SELECT rollup_name, rollup_table, wakeup_interval, last_elapsed_msec,
       last_elapsed_msec * 100.0 / wakeup_interval AS usage_ratio
  FROM v$rollup
 WHERE last_elapsed_msec > 0
   AND wakeup_interval > 0
 ORDER BY last_elapsed_msec DESC;
```

The last query’s `usage_ratio` compares processing time with the execution interval as a percentage. A value above 100 means the last run took longer than one interval. This ratio alone cannot reveal a missing row count or the delay of a particular sensor.

## Notes {#notes}

- `INTERVAL_TIME` is the aggregation interval and `WAKEUP_INTERVAL` is the ROLLUP job execution interval.
- If `LAST_ELAPSED_MSEC` exceeds `WAKEUP_INTERVAL`, the previous execution took longer than the configured interval. Check the amount of source data and the execution interval. The example's `usage_ratio` is the previous execution duration as a percentage of the interval.
- `ENABLED = 0` means the rollup is disabled. Re-enable it with `ALTER ROLLUP rollup_name START`. Set `rollup_name` to the queried `ROLLUP_NAME` value.
- For rollup creation and management, see [TAG Tables and Rollup](/dbms-v2/tables/rollup/overview-use-criteria/#rollup).
