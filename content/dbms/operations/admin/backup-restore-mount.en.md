---
type: dbms
title: "Back up, restore, and mount data"
weight: 80
toc: true
description: "Choose the recovery point and the data you need. Mounting a backup for read-only access and restoring service have different prerequisites."
aliases:
  - /neo/sql/backup-mount/
  - /dbms/operations-configuration-recovery/backup-restore-mount/
  - /dbms-9.0/operations-configuration-recovery/backup-restore-mount/
---

{{< dbms_since >}}

To **check last month’s readings**, [mount the backup](#database-mount). To **recover an instance**, use an [offline restore](#offline-restore). Record row counts and representative values at backup time so that you can distinguish the recovered data from current production data.

{{< dbms-figure "backup" >}}

[SQL syntax](/dbms/sql/syntax/backup-restore-mount-syntax/) · [Edition support](/dbms/reference/support-scope-constraints/backup-mount/) · [Troubleshoot a failed restore](/dbms/troubleshooting/recovery-backup/)

<a id="backup"></a>

## Choose a backup method {#choose-a-backup-method}

| Purpose | Method |
|------|------|
| Full recovery baseline for an instance | Full database backup |
| Move or preserve a specific table | Table backup |
| Changes since a previous backup | Incremental backup |
| Archive a specific time range | Time-range backup |
| Query a backup while the server runs | Read-only mount |
| Recover a single logical database | `RESTORE DATABASE` on Standard Edition 8.7.0 or later |
| Recover an entire instance | Offline restore with `machadmin -r` on Standard Edition |

Before choosing a backup type, check support in the current release for the edition, table types, incremental chains, mounting, and restoration.

<a id="backup-full"></a>

## Full backup {#full-backup}

A full backup provides a recovery point that stands on its own. If the image includes `backup.manifest`, keep it with the data files. Apply the same access, encryption, and retention policies to backups as to the source data.

- The server process accesses the backup path.
- Check free space and quotas on the destination file system.
- Record start and end times, errors, and output size.
- Do not keep the only backup in the same failure domain as the source data.
- Regularly restore to an isolated server and verify key tables.

<a id="backup-table"></a>

<a id="table-backup-ref"></a>

## Table backup {#table-backup}

To find historical records in one table, check support for its type and which indexes and metadata the backup includes. Then mount the table backup. An `BACKUP TABLE` image cannot restore an instance with `machadmin -r`. Compare measurements, check for duplicate keys, and move only the rows you need to a separate table for verification.

<a id="backup-incremental-after"></a>

<a id="incremental-backup-and-after-ref"></a>

## Incremental backup and AFTER {#incremental-backup-and-after}

Keep a backup and its subsequent increments together as a chain. Allow more space than the volume of changed data alone suggests. Each increment includes a full snapshot of [TRANSACTION tables](/dbms/tables/transaction/backup-restore-mount/) at backup time.

{{< dbms-path "Example backup chain" "Monday full backup" "Tuesday increment" "Wednesday increment" "Restore from Wednesday’s path" >}}

To recover through Wednesday, keep all three backups. If Tuesday’s image is missing, do not rely on Wednesday’s image alone. Choose a point in a complete chain that you have successfully test-restored.

- Record each backup's baseline and creation order.
- Check recoverability if an intermediate file is missing.
- Keep the full chain, including the final increment.
- Start a new chain with a full backup when the current one gets long.
- For an offline restore, pass the path of the final increment to `machadmin -r` once. Do not apply each image separately from the full backup onward. Keep all required images and verify that the data is restored to the intended point in time.

<a id="backup-period"></a>

## Time-range backup {#time-range-backup}

Specify a time range with `BACKUP DATABASE FROM ... TO ...` or `BACKUP TABLE ... FROM ... TO ...`. TAG uses `BASETIME`, and LOG uses `_ARRIVAL_TIME`. If you insert yesterday’s alarm into a LOG table today, the date in the message can differ from the date the server received it. Check that your query uses the same time column as the backup.

{{< dbms_since "v9.0.0" >}}

Check the following conditions on Standard Edition.

- If the start time is January 1, 1970 at 00:00:00 UTC, rows at that exact instant are excluded. Check other boundaries with the minimum and maximum timestamps and row count from a query.
- An incremental backup that includes TAG returns `ERR-01654` if its parent is a time-range backup or an increment based on that image. Make a full backup without a time range and specify it in `AFTER`.
- For LOG tables alone, you can continue with increments after a time-range image.
- If you change historical TAG rows, the affected files may be included in subsequent increments. Consider a new full backup after extensive corrections to old data.

### Exercise — query January and restore the full history {#backup-practice}

Sign in as SYS on a **dedicated Standard instance with no other data**. Confirm that `sensor_tag`, `ZZ_J`, and `ops_jan` do not exist and that the server account can write to `/backup`. All output names under `/backup` must be unused. Use the same date format and time zone throughout.

**1. Prepare two January rows and one February row**

```sql
CREATE TAG TABLE sensor_tag (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-01-01 00:00:00'), 10);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-01-01 00:00:01'), 11);
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-02-01 00:00:00'), 12);
EXEC TABLE_FLUSH(sensor_tag);
```

**2. Back up a time range from the table and query it read-only**

```sql
BACKUP TABLE sensor_tag
    FROM TO_DATE('2024-01-01 00:00:00')
    TO TO_DATE('2024-01-31 23:59:59')
    INTO DISK = '/backup/ops-tag-range';
```

Mount the backup only after confirming that it succeeded and `ops_jan` is an unused alias. If mounting fails, do not query or unmount a different image that is already connected.

```sql
MOUNT DATABASE '/backup/ops-tag-range' TO ops_jan;
SELECT NAME, PATH, MOUNTDB FROM V$STORAGE_MOUNT_DATABASES;
```

Query the backup only if `PATH` for the row with `MOUNTDB` set to `OPS_JAN` matches the image you just created. If you get `ERR-02839`, check the mount result and alias first. Do not redirect the query to the source database.

```sql
SELECT COUNT(*), SUM(value) FROM ops_jan.sys.sensor_tag;
```

Expect **2 rows totaling 21** in `ops_jan.sys.sensor_tag`. If you get 3 rows, the query may have read the source, including February’s value of 12. Check the alias in the SQL. This exercise has no fractional-second observations in the last second of January.

Close the query cursor, then unmount only the image attached in this exercise.

```sql
UMOUNT DATABASE ops_jan;
```

**3. Check database time-range backups and incremental backup limits**

```sql
BACKUP DATABASE
    FROM TO_DATE('2024-01-01 00:00:00')
    TO TO_DATE('2024-01-31 23:59:59')
    INTO DISK = '/backup/ops-db-range';
```

Restoring this image offline in a separate empty home leaves **2 rows totaling 21** in `sensor_tag`. The next statement demonstrates an expected error. Run it once, separately from automated success cases.

```sql
BACKUP DATABASE AFTER '/backup/ops-db-range'
    INTO DISK = '/backup/ops-reject';
```

The expected diagnostic is `ERR-01654`. On the source instance, start a new chain with a full backup as shown below.

**4. Prepare SQL NULL and JSON values, then take full and incremental backups**

```sql
CREATE TRANSACTION TABLE ZZ_J (ID LONG PRIMARY KEY, J JSON);
INSERT INTO ZZ_J VALUES (1, NULL);
INSERT INTO ZZ_J VALUES (2, 'null');
INSERT INTO ZZ_J VALUES (3, '{"k":1}');

BACKUP DATABASE INTO DISK = '/backup/ops-full';
INSERT INTO sensor_tag VALUES ('M5', TO_DATE('2024-02-02 00:00:00'), 13);
EXEC TABLE_FLUSH(sensor_tag);
BACKUP DATABASE AFTER '/backup/ops-full' INTO DISK = '/backup/ops-inc';
```

**5. Restore the increment in another empty home and compare the results**

Keep `/backup/ops-full` and `/backup/ops-inc` together. Check the [offline restore prerequisites](#offline-restore) and pass only the final increment, `/backup/ops-inc`, to `machadmin -r`. Use a separate home because the one used for the time-range restore already contains a database. **Only after success**, start the restored server, connect to its port, and compare the results below with the source.

```sql
SELECT COUNT(*), SUM(value) FROM sensor_tag;
SELECT COUNT(*) FROM ZZ_J WHERE ID = 1 AND J IS NULL;
SELECT COUNT(*), COUNT(J) FROM ZZ_J;
```

| Check | Expected result | Interpretation |
|---|---|---|
| `sensor_tag` | 4 rows totaling 46 | The full backup contains 10, 11, and 12. The next increment adds 13. |
| ID 1 in `ZZ_J` | 1 row | `J` in that row is SQL NULL |
| `COUNT(*)` and `COUNT(J)` | 3, 2 | The JSON value `null` and the object both count |

If the results differ, keep the service on its current connection and check the target port, image, and logs. After the exercise, close mounts and sessions and follow the test environment’s retention procedure. Do not delete individual files from production paths or remove parents of incremental backups.

## SQL BACKUP {#sql-backup}

The account running BACKUP needs the required database and table privileges and access to the server path. In production automation, do not hardcode passwords on the command line. Check both exit codes and job status.

Checks before and after execution

1. Verify the target database or table and backup type.
2. Confirm that the destination is a unique path that does not yet exist.
3. Check free space and expected growth.
4. Check backup completion and errors.
5. Verify output files, sizes, and checksums or storage integrity.
6. Validate samples through a mount or restore.

<a id="offline-restore-machadmin-r"></a>

<a id="offline-restore"></a>

## Offline restore {#offline-restore-2}

Use an **empty restore home separate from production** for exercises and verification. Even under a different installation path, `DBS_PATH` might still point to production data. Check each absolute path and port. Stop the target server and run `machadmin -r` with no physical database present. Do not create the database first.

Replacing an existing instance can destroy current data. Verify the preserved source and rollback plan before following the [instance replacement procedure](/dbms/sql/syntax/backup-restore-mount-syntax/#offline-instance-restore-machadmin-r). To recover a logical database alone in Standard Edition 8.7.0 or later, see [online RESTORE DATABASE](/dbms/sql/syntax/backup-restore-mount-syntax/#restore).

- Plan to stop the service and clients. If the source runs Collector (8.5 or 8.7), stop it too. ({{< dbms_version_status "unsupported" "v9.0.0" >}})
- Secure a separate backup of current data and a rollback path.
- Verify the exact backup and chain to restore.
- Check compatibility of the release, edition, and configuration.
- Recheck the target instance and path. For production replacement, have another operator verify them as well.
- Use production runbooks only after successful isolated recovery drills.
- After restoration, verify schemas, row counts, time ranges, and application queries.

{{< callout type="warning" >}}
If the exit code indicates failure or the log contains a restore error, do not start that installation. Preserve the configuration and logs and [diagnose the failure](/dbms/troubleshooting/recovery-backup/#restore-failed). After restoration, check both server startup and application data.
{{< /callout >}}

<a id="database-mount"></a>

## Mount a database {#mount-a-database}

In Standard Edition you can attach a backup under a read-only alias for inspection or selective recovery. Query it from the current database as `alias.owner.table`. You cannot switch to a mounted database with `USE`.

```text
MOUNT DATABASE '/absolute/backup/path' TO mount_name;
UMOUNT DATABASE mount_name;
```

Use a mount name that does not conflict with an active production database. Mount paths and permissions are evaluated for the server process.

<a id="query-database-mount"></a>

<a id="query-a-mounted-database-ref"></a>

## Query a mounted database {#query-a-mounted-database}

```text
SELECT *
FROM mount_name.SYS.table_name
WHERE _ARRIVAL_TIME >= TO_DATE('2026-01-01', 'YYYY-MM-DD');
```

This example assumes a LOG table with `_ARRIVAL_TIME`. For TAG, use the actual column declared as `BASETIME`. Check the table list and schema first, then verify the time range, row count, and sample values. Before copying selected rows, confirm the current schema and duplicate policy.

<a id="mounted-db-read-only-refcount-active-same-name"></a>

<a id="read-only-access-and-mounts-in-use-ref"></a>

## Read-only access and mounts in use {#read-only-access-and-mounts-in-use}

Before mounting a database, check that its name does not conflict with an active database or another mount. Do not run DDL or DML on a mounted database. If open cursors or statements prevent unmounting, close all references before retrying.

<a id="unsupported-support-scope-mount-table-umount"></a>

## Unsupported paths {#unsupported-paths}

Do not depend on `MOUNT TABLE` or `UMOUNT TABLE`, which are not public operational APIs, even if internal syntax appears to succeed. Use the public `MOUNT DATABASE` and `UMOUNT DATABASE` commands.

<a id="table-types-type-backup-mount"></a>

<a id="scope-by-table-type-and-edition-ref"></a>

## Scope by table type and edition {#scope-by-table-type-and-edition}

Backup and mount behavior differs among LOG, TAG, TRANSACTION, LOOKUP, and VOLATILE. VOLATILE keeps the definition after restart but loses the rows. [Repopulate and verify the cache](/dbms/tables/volatile/operations-lifecycle/) before using it for service. See [backup and mount support](/dbms/reference/support-scope-constraints/backup-mount/) for table and edition restrictions.

## Recovery validation checklist {#recovery-validation-checklist}

**Switch service connections only when** the following results match the backup baseline. In particular, the restored server rebuilds TAG indexes of type `INDEX_TYPE TAG` in the background after startup. Queries may be slower until the rebuild finishes. Check the results for accuracy first.

[Handling JSON NULL, TAG, and LOG errors in older backups](/dbms/troubleshooting/recovery-backup/#older-images)

- Database, owner, and table counts
- Key table schemas and indexes
- Row counts and minimum and maximum timestamps
- Sample NULL, string, and numeric values
- Users, privileges, and application connections
- ROLLUP, retention policies, and job status
- Handling of data received after the backup point
- Rollback feasibility and actual recovery duration

### Check indexes after incremental LOG restore {#log-increment}

After restoring an incremental LOG backup on an isolated Standard instance, include tables that received no rows during the last increment.
Check startup logs for LSM index rebuilds. Use `EXPLAIN` to distinguish a full scan from an index lookup, then compare counts and sample values for the same time window and key.

<a id="retention-backup-schedule"></a>

## Restore a database that uses external files {#restore-stages}

{{< dbms_since "v9.0.0" >}} Standard Edition

1. Keep external files and server profiles separately from the backup. Check that the same paths point to the intended storage on the destination server.
2. Logical restores retain the instance’s current stages and grants. Full restores start with empty personal and Internal storage and disabled External stages. Preserve files separately. Mounts block file access. [Restore checklist](/dbms/stage/restore/#verify)
3. Select the restored database, check [ENABLED and privileges](/dbms/stage/operations/#restore), then read a sample as the intended user and verify its contents.

## Back up and restore the retention schedule {#back-up-and-restore-the-retention-schedule}

{{< dbms_since "v9.0.0" >}}

Physical backups include each table’s initial retention schedule anchor, START_TIME, and the next scheduled run, NEXT_RUN_TIME. After a supported physical restore, the following rules apply.

- If the next run is still in the future, the job waits.
- If it has passed, the job runs once and returns to the next future slot on the original schedule.
- It does not run once for every missed slot.

A failure between a successful DELETE and saving the schedule can cause the same run to repeat. Do not assume exactly-once execution. The server may start deleting old data immediately after a restore. Check what you need to retain and which policies apply. The retention worker stays inactive in a database attached with MOUNT.

The existing restrictions on a logical RESTORE of an image containing retention jobs are kept. A physical restore and a logical RESTORE are not presented as the same, interchangeable feature. An image whose meta version does not match is not upgraded automatically by MOUNT. Use the supported restore and upgrade paths, and do not open a new meta with an older engine. See [the complete schedule rules](/dbms/operations/admin/policy-data-retention/#retention-restart).
