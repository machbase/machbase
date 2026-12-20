---
type: dbms
title: "Backup, restore, and mount failures"
weight: 50
toc: true
description: "If a restore leaves an empty database or some tables are missing, check the restore target and backup time first."
aliases:
  - /dbms-9.0/troubleshooting/recovery-backup/
---

{{< dbms_since >}}

{{< callout type="warning" >}}
If a restore command fails, keep the server stopped in that installation home, prevent automatic service restarts and do not initialize a new database. Starting a fresh database does not prove the backup data was restored. Preserve the original data, backup chain and failure logs as they are.
{{< /callout >}}

| Symptom | First checks |
|---|---|
| Cannot create the backup directory. | [Paths, permissions and storage](#failure-backup-restore) |
| `ERR-01654` during an incremental backup | [Time-range backup containing TAG data](#tag-range) |
| Restore fails or required tables are missing after startup. | [Installation home, port and restore exit status](#restore-failed) |
| `Error in json load.` or missing values in an older backup | [Backups in earlier formats](#older-images) |
| Mount or unmount fails. | [Alias, image and open references](#failure-mount) |

<a id="failure-backup-restore"></a>

## Backup or restore fails {#backup-or-restore-fails}

For backup failures, check path permissions for the server process's OS account, available space, existing backups at the same path, and server logs.

```sql
SELECT * FROM V$STORAGE_USAGE;
```

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

Backups use a directory accessible to the database server. `V$STORAGE_USAGE` reports on the storage that contains the database. If backups go to another device, check the free space on its file system separately.

## When an incremental backup’s parent is rejected {#tag-range}

{{< dbms_since "v9.0.0" >}}

Using a time-range backup that includes TAG data, or an increment based on it, as the parent for `AFTER` results in [`ERR-01654`](/dbms/reference/error-codes/). Create a new full backup without time limits and use its path. Repeating the previous command will not fix the error. For a LOG-only backup, you can continue an incremental chain after a time-range image. Compare the accepted and rejected inputs in the [time-range and incremental backup exercise](/dbms/operations/admin/backup-restore-mount/#backup-practice).

## Restore failure or missing tables after startup {#restore-failed}

These steps recover a physical instance in Standard Edition. For a logical database restore, check the restrictions and privileges in [RESTORE DATABASE](/dbms/sql/syntax/backup-restore-mount-syntax/#restore).

1. Record the exit code of the failed `machadmin -r`, the original error text, `machadmin.trc` and the backup path used.
2. Check `MACHBASE_HOME`, `DBS_PATH`, the actual binary, service settings and connection port. Stop if any path points to the source or another instance.
3. Check parent backups, `backup.manifest`, version, edition and integrity. If you copied only the final increment, obtain all required parents.
4. Restore in a **separate installation home where the server is stopped and no physical database exists**. For table backups, use a mount to query the contents.
5. Start the server only after confirming a successful restore. Use the [recovery checklist](/dbms/operations/admin/backup-restore-mount/#recovery-validation-checklist) to compare expected tables, row counts, time ranges, NULLs and business keys.

If the server starts but you cannot find the data, recheck the connection address, current logical database, table owner and privileges. If the original records are available, maintain their retention policy until verification is complete.

`machadmin -d` destroys the current instance’s physical database. Never use it for diagnosis or a restore test. Before replacing a production instance directly, verify the backup, rollback plan and explicit approval, then follow the [step-by-step replacement procedure](/dbms/sql/syntax/backup-restore-mount-syntax/#offline-instance-restore-machadmin-r).

## Recovering from an older backup {#older-images}

{{< dbms_since "v9.0.0" >}}

### Restore fails on a JSON column in a TRANSACTION table {#restore-fails-on-a-json-column-in-a-transaction-table}

Older backups containing SQL NULL bound through JDBC can produce `Error in json load.` during restore even when `IS NULL` is true on the source. Restore the full Standard backup to an empty home using the corrected `machadmin -r` in 9.0.

A server upgrade leaves existing rows in their previous storage representation. Even **a fresh backup made after the upgrade** may contain rows in the old format. Check more than just the backup date.

| Recovery method | Handling of legacy JSON NULL values |
|---|---|
| Restore the entire database with `machadmin -r` in a separate empty home. | Correct values that meet the conditions below to SQL NULL. |
| `MOUNT DATABASE` or SQL `RESTORE DATABASE ... FROM DISK` | No correction. JSON reads can fail. |
| Table-level backup | Automatic correction is unavailable. Obtain a verified full database backup. |

- The backup must pass integrity checks. The correction treats a value as SQL NULL only for a nullable JSON column when the value has zero length and the NULL marker is missing. The original backup remains unchanged.
- Check the `Restore legacy JSON NULL` entry in `machadmin.trc` for the table ID and number of corrections. The JSON value `null` remains unchanged. Mounted images do not receive the automatic correction.
- Automatic correction excludes zero-byte values in NOT NULL columns, nonempty invalid JSON and failures of integrity checks. Preserve the error and obtain a different verified image.

As in [Compare SQL NULL and JSON null](/dbms/operations/admin/backup-restore-mount/#backup-practice), check the table row count separately from the column’s non-NULL count. Once you have corrected and verified the data, create a new full backup.

### Missing values in TAG and LOG backups {#missing-values-in-tag-and-log-backups}

The following checks apply to images created before the relevant fixes. They describe possible symptoms. If the source is still available, keep the original backup and create a separate new backup for comparison.

| Earlier image conditions or symptoms | Action and verification |
|---|---|
| Increment after a time-range TAG backup | Startup may fail or data may be missing. Start a new chain with a full backup without time limits. |
| Time-range image created during TAG ingestion | Check for out-of-range observations, then create a fresh backup. |
| Missing observations in a full or incremental backup created during bulk TAG ingestion | If you have the source, create a fresh full backup. Otherwise, include subsequent increments in the chain, restore in isolation and identify any missing data. |
| Startup never completes with an image made during TAG ingestion. | Restore a compatible backup to a separate home using a corrected version. Take a new backup if required files are missing. |
| Old rows reappear or new rows are missing in a TAG backup made after deleting all rows. | Create a new full backup. Check old and new data separately after restoring. |
| Increment after DELETE or UPDATE on TAG since the previous backup | Compare deleted and corrected values. If you corrected historical rows in an earlier version, start a new full backup chain after upgrading. |
| Missing long VARCHAR values or TAG values lengthened by UPDATE, or `ERR-01874` | Take a fresh backup from the source. If a mount reports `ERR-01870`, restore a supported database image separately or repeat the backup. |
| Backup created while TAG metadata was being deleted | Check for missing tables and startup failures, then create a new backup. |
| Query on an `INDEX_TYPE TAG` index reports `ERR-01882`. | Restore with a compatible corrected version. Verify index rebuild status and results. |
| Time-range LOG backup with indexes fails to start or omits results after mounting. | Restore separately with the corrected version and compare indexed query results with the source, or take a fresh backup. |
| LOG rows inserted with a past `_ARRIVAL_TIME` are missing from an older incremental backup. | Compare counts and older timestamp samples in the source and restored databases. Take a new full backup if the source is available. |

If the source is missing or compatibility is unclear, leave the image untouched. Send support the versions that created and restored the backup, the failed stage, table type, first error and logs.

<a id="failure-mount"></a>

## A restored stage cannot be opened {#stage-disabled}

{{< dbms_since "v9.0.0" >}} Standard Edition

If `M$SYS_STAGES.ENABLED` is 0, access to external files is disabled in the new database. Reinstalling a profile or using `SET READ WRITE` cannot enable it. [Check the location and accounts](/dbms/operations/admin/backup-restore-mount/#restore-stages), then register a new stage or restore with `INCLUDING STAGES`. Mounted backups do not allow stage file access.

## Mounting fails {#mounting-fails}

Check the [support matrix](/dbms/reference/support-scope-constraints/backup-mount/) and compare the mount list, alias, backup path and the server process’s read access. Mounting is a read-only check. Test a separate restore even when mounting succeeds.

```sql
SELECT * FROM V$STORAGE_MOUNT_DATABASES;
```

This example assumes a backup with `target_table` owned by `SYS`. Substitute your own path, owner and table name. Query it as `alias.owner.table` without switching with `USE backup_check`.

```sql
MOUNT DATABASE '/backup/sc15_snapshot' TO backup_check;
```

Proceed only if the mount succeeded and you confirmed that `MOUNTDB` and `PATH` in the [mount list](/dbms/reference/system-catalog/vstorage-mount/#query) above match the alias you chose and the real image path. `ERR-02839` calls for a check of the alias and mount status. It does not indicate that the backup contains zero rows.

```sql
SELECT COUNT(*) FROM backup_check.sys.target_table;
```

Compare the row count with the count recorded at backup time. Finish verification, close the cursor and then unmount only the alias you attached for this check.

```sql
UMOUNT DATABASE backup_check;
```

If unmounting fails, close cursors and finish statements that refer to the mount, then retry. Verify that the alias is gone from `V$STORAGE_MOUNT_DATABASES`. Even if mounting or restoring fails, never edit database files or server metadata manually.
