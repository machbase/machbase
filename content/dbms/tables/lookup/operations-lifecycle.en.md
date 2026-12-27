---
type: dbms
title: Change LOOKUP data and verify recovery
weight: 70
toc: true
description: Compare sensor rows before and after a status change and check persistence, in-memory updates, and restoration from backup.
nextstep: tables/lookup/constraints-errors-troubleshooting
aliases:
  - /dbms/lookup-table-usage/operations-lifecycle/
  - /dbms-9.0/lookup-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

Disable only `TEMP-01` among the two sensors in Seoul. After the change, only one sensor in Seoul
should be `READY`. Reports that use the reference table can change even when the original measurements
remain the same.

| When | Item to check |
|---|---|
| [Before and after the change](#operate-lookup-change) | Row counts for the same predicate, old and new values of the selected sensor |
| Server restart | Space to rebuild the in-memory table and indexes from all rows on disk |
| [Restore a backup](#recovery-support-scope-backup-lookup) | Sample sensor locations and states, plus TAG and LOG join results |

<a id="lifecycle-lookup-data"></a>

## Data lifecycle {#data-lifecycle}

Manage LOOKUP data through creation, insertion, updates, reference, backup, and recovery.

```
Create a table
  └── Load reference data
        └── JOIN or reference the data in TAG, LOG or TRANSACTION queries
              └── UPDATE or DELETE during operation
                    └── Back up, restore, or mount
```

Even a small reference table can change the interpretation of query results. Record the values
before and after a change and the time it takes effect.

<a id="operate-lookup-change"></a>

## Change reference data {#change-reference-data}

Use the following sequence to change LOOKUP data during operation.

1. Query the rows to change.
2. Check which records and reports the change affects.
3. Execute UPDATE or DELETE.
4. Execute `EXEC TABLE_REFRESH(table_name)` if needed.
5. Verify visibility with representative queries.

Use `TABLE_REFRESH` to reload the LOOKUP data stored on disk into memory. Ordinary SQL changes
do not require a refresh each time. For names, privileges and errors, see [TABLE_REFRESH syntax](/dbms/sql/syntax/execute-procedure-syntax/#table-refresh).

This exercise changes the state of one sensor. To check the result of a regular `UPDATE`, you can
skip the intermediate `EXEC TABLE_REFRESH` and run the following `SELECT` directly.

```sql
CREATE LOOKUP TABLE ch9_ops_sensor (
    sensor_id  VARCHAR(32) PRIMARY KEY,
    site       VARCHAR(16),
    status     VARCHAR(16),
    updated_at DATETIME
);

INSERT INTO ch9_ops_sensor VALUES ('TEMP-01', 'SEOUL', 'READY', NOW);
INSERT INTO ch9_ops_sensor VALUES ('TEMP-02', 'SEOUL', 'READY', NOW);
INSERT INTO ch9_ops_sensor VALUES ('TEMP-03', 'BUSAN', 'READY', NOW);

-- Query the rows to change.
SELECT sensor_id, site, status FROM ch9_ops_sensor WHERE sensor_id = 'TEMP-01';

-- Apply the change.
UPDATE ch9_ops_sensor
   SET status = 'INACTIVE', updated_at = NOW
 WHERE sensor_id = 'TEMP-01';

-- Run only if the in-memory copy needs to be reloaded from storage.
EXEC TABLE_REFRESH(ch9_ops_sensor);

-- Verify with a representative query.
SELECT sensor_id, status FROM ch9_ops_sensor ORDER BY sensor_id;
```

Only TEMP-01 changes to `INACTIVE`. The other two rows remain `READY`.

Always check the target count before bulk changes.

```sql
SELECT COUNT(*) FROM ch9_ops_sensor
 WHERE site = 'SEOUL' AND status = 'READY';
```

COUNT now returns 1 because TEMP-01 has already changed. Count before the change to capture the
original set of affected rows.

```sql
DROP TABLE ch9_ops_sensor;
```

<a id="recovery-support-scope-backup-lookup"></a>

<a id="backup-and-recovery-support-ref"></a>

## Backup and recovery support {#backup-and-recovery-support}

LOOKUP is stored on disk and included in database backups. After restoration, all rows are loaded
into memory and indexes are rebuilt. For commands and edition support, see [Backup, restore and mount](/dbms/operations/admin/backup-restore-mount/).
Verify the restored locations and states by joining representative sensor keys with measurement history.

<a id="lifecycle-lookup-monitoring"></a>

## Operational checks {#operational-checks}

- Keep reference-data change history in a separate log or operational procedure.
- Check the target count before bulk UPDATE/DELETE.
- Consider indexes on frequent join columns.
- Check startup time and LOOKUP row/index memory usage at actual data scale.
- Check `LOOKUP_APPEND_UPDATE_ON_DUPKEY` when using Append duplicate-key handling.
- Verify reference results with representative JOIN queries after backup recovery.

## Reload errors {#reload-failed}

If a column addition or reload blocks access on Standard, check the recovery command in the error. [When to use TABLE_REFRESH](/dbms/sql/syntax/execute-procedure-syntax/#refresh-recovery)
