---
type: dbms
title: Correct TAG values and retain originals
weight: 110
toc: true
description: Compare overwriting a reading with storing a separate correction. Handle NULL corrections, rebuilds, and audit records.
nextstep: tables/rollup/rollup-rebuild
aliases:
  - /dbms/tag-table-usage/tag-data-update-correction/
  - /dbms-9.0/tag-table-usage/tag-data-update-correction/
---

{{< dbms_since "v8.7.0" >}}

A thermometer recorded 99.0. Your report should distinguish a reference reading of 25.0 from an
invalid measurement with no valid replacement. Decide whether you also need to inspect the original later.

| Goal | How to correct | Effect on aggregates |
|---|---|---|
| Replace a bad reading with a confirmed value | [Change DATA directly](#correction-performance-bulk-considerations-tag-data-update) | Rebuild affected intervals in existing ROLLUPs |
| Preserve the original 99.0 and apply only a valid replacement | [Correction flag and separate value](#design-correction-tag) | Aggregate the valid values selected in the query separately |
| Invalidate a measurement | Set the flag to 1 and the corrected value to NULL | Distinguish NULL from numeric 0 when checking counts and averages |

Use Machbase 9.0 Standard Edition for the `UPDATE` exercise below.

<a id="correction-performance-bulk-considerations-tag-data-update"></a>

## Correct values directly {#correct-values-directly}

Specify both tag name and BASETIME conditions. The right-hand side of SET cannot refer to existing
columns of a row, so expressions like `SET value = value + 1` are invalid. Supply a calculated
value or bind parameter. Check that the following table name is unused before you create it. The
example adds a default ROLLUP to verify the corrected aggregate as well.

```sql
CREATE TAG TABLE ch5_correction (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED,
    status INTEGER
) WITH ROLLUP;
INSERT INTO ch5_correction VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 0);
INSERT INTO ch5_correction VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:30:00', 'YYYY-MM-DD HH24:MI:SS'), 99.0, 0);
INSERT INTO ch5_correction VALUES
    ('TEMP-02', TO_DATE('2026-01-01 12:30:00', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 0);
EXEC TABLE_FLUSH(ch5_correction);
```

{{< callout type="warning" >}}
This exercise changes **both rows from 12:00 up to but excluding 13:00** to 25.0. To correct only
one error at 12:30, use a narrower predicate. Specify the name and exact time, then verify that
only one row matches.
{{< /callout >}}

### Check scope, update, and query again {#check-scope-update-and-query-again}

**1. Check the rows to correct.** This exercise uses `TABLE_FLUSH` to process the input buffer.
You do not need it after each production write. It does not guarantee when all queries will see
the results.

```sql
SELECT COUNT(*), MIN(value), MAX(value)
  FROM ch5_correction
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time < TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

| Count | Minimum | Maximum |
|---:|---:|---:|
| 2 | 10.0 | 99.0 |

**Continue only if your result matches the one above.** A query immediately after insertion can
show `0, NULL, NULL` for the same range. Even then, the subsequent `UPDATE` can change two rows.
Wait briefly and rerun only the same `SELECT` without reinserting or correcting anything. If it
still differs, check the session, measurement time and range in [Querying immediately after input](/dbms/architecture/visibility/).

**2. Apply the correction with exactly the verified predicate and read all rows again.**

```sql
UPDATE ch5_correction SET value = 25.0, status = 1
 WHERE name = 'TEMP-01'
   AND time >= TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time < TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS');
SELECT name, time, value, status
  FROM ch5_correction ORDER BY name, time;
```

Both `TEMP-01` rows change to `value=25.0` and `status=1`. The `TEMP-02` row keeps `20.0` and `0`.
A preliminary `COUNT` does not lock those rows. If new input can arrive concurrently, control the
cutoff time and range separately.

### Multiple tags and error handling {#multiple-tags-and-error-handling}

Select tags with `=`, `IN` or `LIKE`. Before modifying many tags or long periods, check the target
names and row count and split the work into smaller ranges. Multiple tags can be processed sequentially.
After an error, some rows may already have changed. Check corrected values and remaining targets
before retrying.

Define consecutive intervals with `>= start AND < end` to avoid processing boundary rows twice.
Ending a day at `23:59:59` can miss fractional seconds that follow. See [TAG UPDATE](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)
for exact predicate and binding rules.

### Rebuild ROLLUP {#rebuild-rollup}

Correcting source data does not automatically update existing ROLLUP results. For the `WITH ROLLUP`
hierarchy in this exercise, rebuild the corrected range as follows. Follow [Rebuild ROLLUPs](/dbms/tables/rollup/rollup-rebuild/)
to check progress and verify the results.

`ROLLUP_REBUILD` recalculates through the bucket containing the end time. The earlier `UPDATE`
excludes a row at exactly 13:00, but the command below may also process the bucket containing 13:00.
In production, check [bucket boundaries](/dbms/tables/rollup/rollup-rebuild/#time-arguments-and-bucket-boundaries)
and verify that source rows for higher-level aggregates remain available.

```sql
EXEC ROLLUP_REBUILD(ch5_correction, 'TEMP-01',
    TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'),
    TO_DATE('2026-01-01 13:00:00', 'YYYY-MM-DD HH24:MI:SS'));
```

<a id="design-correction-tag"></a>

## Preserve original readings and apply NULL corrections {#preserve-original-readings-and-apply-null-corrections}

Store original and corrected values in separate columns to retain the initial
value. A corrected value may itself be NULL, so use a flag instead of testing
only `corrected_value IS NOT NULL`.

```sql
CREATE TAG TABLE ch5_correction_overlay (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    raw_value DOUBLE,
    corrected_value DOUBLE,
    is_corrected SHORT
);
INSERT INTO ch5_correction_overlay VALUES
    ('TEMP-01', TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 99.0, NULL, 0);
UPDATE ch5_correction_overlay
   SET corrected_value = NULL, is_corrected = 1
 WHERE name = 'TEMP-01'
   AND time = TO_DATE('2026-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS');
SELECT name, raw_value, is_corrected,
       CASE WHEN is_corrected = 1 THEN corrected_value ELSE raw_value END AS effective_value
  FROM ch5_correction_overlay;
```

The query returns raw_value=99.0, is_corrected=1 and effective_value=NULL. With a flag of 0, it
selects the original value. Because this selection happens in the query, raw_value stays unchanged.
A default ROLLUP does not automatically aggregate the CASE expression. Rebuilding raw_value alone
cannot incorporate this correction. Plan a separate query and aggregation model for effective values.

| Source | Correction flag | Corrected value | Value for the report |
|---|---|---|---|
| 99.0 | 0 | NULL | 99.0, use the original |
| 99.0 | 1 | NULL | NULL, invalid measurement |
| 99.0 | 1 | 0.0 | 0.0, valid zero reading |
| 99.0 | 1 | 25.0 | 25.0, confirmed reading |

An expression that always falls back to the original value when the correction is NULL cannot distinguish
the second case.

## Correction history and validation {#correction-history-and-validation}

Record separate history to retain reasons and operators for repeated changes.

```sql
CREATE LOG TABLE ch5_correction_log (
    sensor_name VARCHAR(64),
    target_time DATETIME,
    old_value DOUBLE,
    new_value DOUBLE,
    reason VARCHAR(256),
    corrected_by VARCHAR(64)
);
```

A TAG update and a LOG history insert cannot participate in a single TRANSACTION table transaction.
In the application, define the order, handling of partial failures and an ID that identifies the
same operation across retries. Creating a table alone does not record an audit history.

After correction, verify original/effective values, affected-row counts, interval
statistics, and reports. Then remove only exercise objects. The CASCADE below
also deletes the ROLLUPs of ch5_correction.

```sql
DROP TABLE ch5_correction CASCADE;
DROP TABLE ch5_correction_overlay;
DROP TABLE ch5_correction_log;
```
