---
type: dbms
title: "ROLLUP lag and differences from source data"
weight: 70
toc: true
description: "Check for delayed input, differences in aggregation conditions, or corrections to historical rows. Each requires a different response."
aliases:
  - /dbms/tag-rollup-usage/constraints-errors-troubleshooting/rollup-troubleshooting/
  - /dbms-9.0/troubleshooting/rollup/
  - /dbms-9.0/tag-rollup-usage/constraints-errors-troubleshooting/rollup-troubleshooting/
---

{{< dbms_since >}}

| What you observed first | What to check | Next steps |
|---|---|---|
| A reading just inserted is still missing. | Is the job active? Is the unprocessed range shrinking? | [Check status](#1-check-state-and-scope), then process new input. |
| Counts or averages differ. | Conditions, time boundaries and aggregation rules | [Compare the same inputs and aggregates](#2-compare-the-same-dataset) |
| Aggregates stay the same after historical corrections. | Availability of the original rows and supported rebuild configurations | [Decide how to correct and rebuild](#4-historical-corrections-and-rebuilding) |

Replace the example names with the table and job you are investigating. Leave existing aggregates in place until you identify the cause. Avoid dropping or rebuilding them during diagnosis.

## 1. Check state and scope {#1-check-state-and-scope}

```sql
SELECT ROLLUP_NAME, ROLLUP_TABLE, ROOT_TABLE, EXT_TYPE,
       INTERVAL_TIME, WAKEUP_INTERVAL, ENABLED, RUN_STATE, LAST_ELAPSED_MSEC
  FROM V$ROLLUP ORDER BY ROLLUP_NAME;
SHOW ROLLUPGAP;
```

Run SHOW ROLLUPGAP only in machsql. Do not send it through an SDK SQL API. The gap measures the difference in processed RIDs. It does not tell you the elapsed delay or whether corrections to the source are complete. Record state across levels and Cluster nodes, plus server build, database and owner.

## 2. Compare the same dataset {#2-compare-the-same-dataset}

| Symptom | Check |
|---|---|
| Some samples are missing | Whether a conditional ROLLUP candidate was selected and matches the raw-data filter |
| FIRST/LAST error | Whether the candidate is EXTENSION and composite keys/directions match (`ERR-02813`) |
| No candidate for monthly/daily queries | Whether stored-interval selection rules were confused with query buckets |
| Average differs | NULL handling, valid counts, reaggregation of partial averages, and tag grouping |
| Values unchanged after raw-data correction | Whether FORCE was incorrectly used to revisit history and REBUILD is needed |
| JSON counts differ | Distinction among source documents, SQL NULL, per-path counts, and document aggregate counts |

Suppose the first interval contains readings of 10 and 14, and the next contains only 30. The interval averages are 12 and 30. Their unweighted mean is 21, but the mean of all three readings is 18. Recalculate with the sum and count of non-NULL values for each interval, then compare with the raw data for the same tag.

Query raw data with DATE_TRUNC/DATE_BIN and GROUP BY, and stored aggregates with rollup(). Keep tags, timestamps, origin, end boundaries, and aggregate functions identical. Do not assume rollup() falls back to a raw-data scan when no applicable ROLLUP exists.

Composite FIRST/LAST requires EXTENSION and matching keys and directions. An existing but incompatible ROLLUP_TABLE target returns `ERR-02813` (`Token = ROLLUP ordering mismatch, Unit = 0`). A nonexistent target returns `ERR-02025`. Other ROLLUP validation errors may appear first.

## 3. Catch up with new input {#3-catch-up-with-new-input}

In `V$ROLLUP` from step 1, locate the row whose `ROOT_TABLE` is the table under investigation. Check the job’s `ENABLED` and `RUN_STATE`. Replace `rollup_name` below with **the `ROLLUP_NAME` value** in that row. The source table name and `ROLLUP_TABLE` are not valid substitutes. If no such job exists, skip this step and check the current database, owner and whether you created the ROLLUP.

```sql
ALTER ROLLUP rollup_name FORCE;
SHOW ROLLUPGAP;
```

If `ALTER ROLLUP` returns `ERR-02654`, Machbase cannot find the specified job name. Check the actual name in `V$ROLLUP`. The following `SHOW ROLLUPGAP` command works only in `machsql`.

WAKEUP wakes the job. FORCE waits for it to catch up. If the job is stopped, verify its status before issuing START. For several levels, start at the lowest one. After processing finishes, compare raw counts and aggregates through the same instant. `ALTER SYSTEM FLUSH ROLLUP` is unsupported.

## 4. Historical corrections and rebuilding {#4-historical-corrections-and-rebuilding}

Even in Standard Edition, not every ROLLUP configuration supports REBUILD. First check for a complete automatic hierarchy, supported Custom intervals and buckets, and retained raw data. Use supported constant strings or TO_DATE expressions for time arguments. The entire bucket containing the specified timestamp is recalculated.

Account for stopping and restarting related jobs and for partial failures. After success or failure, verify results and actual active state. Follow the [REBUILD Tutorial](/dbms/tables/rollup/rollup-rebuild/) and [Argument Contract](/dbms/sql/syntax/rollup-rebuild-syntax/).

## 5. Information for support {#5-information-for-support}

- Server build, edition, client, and connection target
- TAG schema, ROLLUP definitions, predicates, and dependencies
- State, gap, and observation time
- Compared raw-data and ROLLUP SQL, time zone, origin, expected and actual results
- First error and recent raw-data corrections, deletions, bulk ingestion, or configuration changes
