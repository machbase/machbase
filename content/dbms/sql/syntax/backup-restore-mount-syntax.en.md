---
type: dbms
title: BACKUP, RESTORE, and MOUNT
weight: 170
toc: true
description: Use MOUNT to inspect a backup in read-only mode, RESTORE to restore a logical database, and machadmin to recover an instance.
aliases:
  - /dbms/reference/sql/syntax/backup-restore-mount-syntax/
  - /dbms-9.0/reference/sql/syntax/backup-restore-mount-syntax/
---

{{< dbms_since >}}

## Choose the right command {#choose-backup}

| Task | Command | Check before starting |
|---|---|---|
| Save a full or incremental backup | [BACKUP DATABASE](#backup) | Backup scope, parent path, and new output path |
| Back up a single table | [BACKUP TABLE](#table-backup) | Inspect the completed backup with a read-only mount |
| Compare live data with a backup | [MOUNT DATABASE](#mount-database) | A supported single-catalog image and a unique alias |
| Add or replace a logical database | [RESTORE DATABASE](#restore) | SYS privileges, active references to the target, and its owner |
| Recover an entire instance | [machadmin -r](#offline-instance-restore-machadmin-r) | A **separate restore home** with the server stopped and no physical database present |

The available procedures depend on your edition. Check [Backup and mount support](/dbms/reference/support-scope-constraints/backup-mount/) first. Example paths are on the database server, and each backup needs a new output directory that does not yet exist.

> Nonadministrative users need privileges for the operation. Replace `database_name` and `user_name` below with the actual names.
> ```sql
> GRANT BACKUP ON DATABASE database_name TO user_name;
> GRANT MOUNT ON MACHBASEDB TO user_name;
> ```

---

## BACKUP {#backup}

{{< sql_syntax name="backup" >}}

{{< sql_syntax name="incremental" >}}

### Logical database backup {#logical-database-backup}

```text
BACKUP {DATABASE [db_name] | TABLE [owner.]table_name}
  [AFTER 'base' | FROM start_time TO end_time]
  INTO {DISK | S3} = 'path'
  [WITH (COMPRESSION = {NONE | LZ4}, PARALLEL = n)];
```

[DISK](/dbms/backup/disk/) · [S3](/dbms/backup/s3/) · [STAGE](/dbms/backup/stage/) · [LZ4 / PARALLEL](/dbms/backup/options/)

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/full';
BACKUP DATABASE SALES INTO S3 = '@SYS.VAULT/sales/full' WITH (COMPRESSION = LZ4, PARALLEL = 4);
```

{{< dbms_since "v8.7.0" >}}

### Full backup {#full-backup}

[Select a scope](/dbms/backup/scope/). Omitting the name in the default DB selects the entire instance. Name the database for mounting or online restore.

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/full';
```

### Incremental backup {#incremental-backup}

[Incremental points](/dbms/backup/incremental/) reference shared objects under one parent. Restore the selected point once, copy the entire [COPY_PATH](/dbms/backup/transfer/) and use [DROP BACKUP](/dbms/backup/cleanup/) for deletion.

```sql
BACKUP DATABASE SALES AFTER '/backup/sales/full' INTO DISK = '/backup/sales/inc1';
```

### Time-Range backup {#time-range-backup}

[Range backups](/dbms/backup/range/) include both endpoints. No table type can use a range point as an incremental base.

```sql
BACKUP DATABASE SALES FROM TO_DATE('2026-01-01') TO TO_DATE('2026-01-02') INTO DISK = '/backup/sales/jan';
```

{{< dbms_since "v9.0.0" >}}

### Table backup {#table-backup}

{{< sql_syntax name="backup-table" >}}

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR INTO DISK = '/backup/sensor/full';
USE MACHBASEDB;
```

[MOUNT DATABASE](/dbms/backup/mount/) · [MOUNT TABLE](/dbms/backup/mount-table/) · Use only database or table images.

## RESTORE {#restore}

{{< sql_syntax name="restore" >}}

[Online restrictions and REPLACE](/dbms/backup/online/#limits) · [Offline S3 restore](/dbms/backup/offline/)

{{< dbms_since "v8.7.0" >}} **Restore a logical database in Standard Edition**

Restore a named logical database while the server is running. Restoring under a new name keeps the current data available for comparison. Run the next two examples separately.

```sql
restore_database_stmt ::=
    'RESTORE DATABASE' database_name 'FROM' { 'DISK' | 'S3' } '=' 'backup_path'
    [ 'REMAP OWNER' old_owner 'TO' new_owner ] ...
    [ 'REPLACE' ]
```

{{< dbms_since "v9.0.0" >}} **STAGE**

Logical restores retain the instance’s current stages and grants. Full restores start with empty personal and Internal storage and disabled External stages. Preserve files separately. Mounts block file access. [Restore checklist](/dbms/stage/restore/#verify)

```sql
RESTORE DATABASE factory_a_copy
  FROM DISK = '/backup/factory_a_20260806'
  REMAP OWNER APP_A TO APP_ARCHIVE;
```

**Replacing an existing logical database** is a separate operation. First make the target read-only and release all references to it. Use `REPLACE` only after checking existing contents and privileges and saving a recovery copy.

```sql
RESTORE DATABASE factory_a
  FROM DISK = '/backup/factory_a_20260806'
  REPLACE;
```

SYS performs online restore. Database and object grants of a user DB attach to the restored target. Restoring MACHBASEDB as a user DB preserves object grants but excludes server administration privileges. Test access as the application user.

### Offline instance restore (`machadmin -r`) {#offline-instance-restore-machadmin-r}

This Standard Edition procedure restores the entire physical database to the backup point. **For a test restore, use a different installation home and data path from the source, along with an unused port.** Leave the original database intact when testing recovery of an existing service.

1. On the source, confirm the backup and recovery point and the expected row counts and time ranges for each table.
2. Compare the target `MACHBASE_HOME` and `DBS_PATH` with the home where you will actually run the command. Stop if they point to the source data path.
3. Verify that the target server is stopped. Leave the physical database uncreated.

Run the following restore command in the target home. For an incremental restore, use the [last incremental backup path](#restoring-an-incremental-backup) below.

```bash
machadmin -r /backup/machbase_20240101
```

{{< callout type="warning" >}}
Check the exit code and success message. If the restore failed or the outcome is unclear, leave the server stopped and [check the restore log and backup chain](/dbms/troubleshooting/recovery-backup/#restore-failed). Initializing the database with `machadmin -c` prevents you from verifying recovery of the original data.
{{< /callout >}}

Proceed only in the home where you confirmed a successful restore.

```bash
machadmin -u
machadmin -e
```

Check the host and port. Switch application connections only after comparing the tables, row counts, time ranges, NULL values, and application query results with the backup point. See the [recovery checklist](/dbms/operations/admin/backup-restore-mount/#recovery-validation-checklist).

#### When you must replace the original instance {#when-you-must-replace-the-original-instance}

Run the commands in this section individually. First, **back up the current data separately and verify that you can restore it**. If you can still read the source, use the following command to preserve its current state. Set `/backup/before_restore` to a new directory outside the data path being replaced.

```sql
-- /secure/path/pre_restore_backup.sql
BACKUP DATABASE INTO DISK = '/backup/before_restore';
```

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS \
  -f /secure/path/pre_restore_backup.sql
```

1. Check the exit code, look for errors in the output, and confirm backup completion. Verify that you can restore into a separate home.
2. Confirm the replacement target and fallback procedure, stop dependent services, and shut down the server normally with `machadmin -s`.
3. **`machadmin -d` deletes the instance's existing physical database.** Run it only for an explicitly approved production replacement that uses this procedure, after confirming that the existing data has been preserved.
4. Stop if the target still contains a database or the path is uncertain. After checking, resume at the `machadmin -r` step above.

### Restoring an incremental backup {#restoring-an-incremental-backup}

[Incremental points](/dbms/backup/incremental/) reference shared objects under one parent. Restore the selected point once, copy the entire [COPY_PATH](/dbms/backup/transfer/) and use [DROP BACKUP](/dbms/backup/cleanup/) for deletion.

[Instance restore only](/dbms/backup/offline/). Use a separate stopped home with an empty DB path.

```bash
machadmin -r /backup/server/inc1
```

### Main machadmin options {#main-machadmin-options}

| Option | Description |
|------|------|
| `-s` (`--shutdown`) | Shut down the server normally |
| `-k` (`--kill`) | Force server termination |
| `-u` (`--startup`) | Start the server |
| `-d` (`--destroydb`) | Destroy the current database |
| `-r path` (`--restore`) | Restore from the specified backup path |

---

## MOUNT DATABASE {#mount-database}

{{< sql_syntax name="mount" >}}

[MOUNT DATABASE](/dbms/backup/mount/) · [MOUNT TABLE](/dbms/backup/mount-table/) · Use only database or table images.

Use a separate database image containing SYS.SENSOR_LOG for this example.

```sql
MOUNT DATABASE '/backup/logs/full' TO backup_db;
```

Supply a point directory or S3 path and an unused alias.

### Querying mounted databases {#querying-mounted-databases}

Refer to a mounted table as `mount_name.user_name.table_name`. Ordinary users need `USAGE` on the mounted database and `SELECT` on the table. The join below assumes that `name` identifies each row. Multiple measurements at different times under one name can multiply rows when joined by name alone. Include the actual unique key and timestamp in the comparison.

```sql
-- Query a mounted database table
SELECT * FROM backup_db.sys.sensor_log
 WHERE _arrival_time > TO_DATE('2024-01-01','YYYY-MM-DD');

-- Join current and mounted database tables
SELECT a.name, a.value AS current_val, b.value AS backup_val
  FROM sensor_log a
  JOIN backup_db.sys.sensor_log b ON a.name = b.name;
```

---

## UMOUNT DATABASE {#umount-database}

{{< sql_syntax name="umount" >}}

```sql
umount_database_stmt ::=
    'UMOUNT DATABASE' mount_name
```

Detaches a mounted database.

```sql
UMOUNT DATABASE backup_db;
```

Open cursors or queries that reference the mount can prevent unmounting. Identify their owners, close the cursors or finish the queries, and try again. Check the [mount list](/dbms/troubleshooting/recovery-backup/#failure-mount) to confirm that the alias is gone.

---

## Limitations and considerations {#limitations-and-considerations}

{{< dbms_version_status "changed" "v9.0.0" >}}

[Select a scope](/dbms/backup/scope/). Omitting the name in the default DB selects the entire instance. Name the database for mounting or online restore.

[Range backups](/dbms/backup/range/) include both endpoints. No table type can use a range point as an incremental base.

[MOUNT DATABASE](/dbms/backup/mount/) · [MOUNT TABLE](/dbms/backup/mount-table/) · Use only database or table images.

[Standard · DISK / S3](/dbms/backup/) · [Cluster](/dbms/reference/support-scope-constraints/backup-mount/) · [Compatibility](/dbms/backup/migration/)

## Related documentation {#related-documentation}

- [Choose a backup image and verify recovery](/dbms/operations/admin/backup-restore-mount/)
- [Grant backup and mount privileges with GRANT/REVOKE](/dbms/sql/syntax/user-auth-syntax/#grant-revoke)

## SHOW BACKUP {#show-backup}

{{< sql_syntax name="backup-show" >}}

[SHOW BACKUP](/dbms/backup/show/) · [V$BACKUP_HISTORY](/dbms/reference/system-catalog/backup/#history)

```sql
SHOW BACKUP;
SHOW BACKUP '/backup/sales';
SHOW BACKUP '/backup/sales/inc1';
SHOW BACKUP POLICIES;
```

## VERIFY / DROP / RECLAIM {#manage-backup}

{{< sql_syntax name="backup-manage" >}}

[VERIFY](/dbms/backup/verify/) · [DROP / RECLAIM](/dbms/backup/cleanup/) · SYS

```sql
VERIFY BACKUP '/backup/sales/inc1';
-- DROP BACKUP '/backup/sales/full';
-- RECLAIM BACKUP '/backup/sales';
```

## MOUNT / UMOUNT TABLE {#mount-table}

{{< sql_syntax name="mount-table" >}}

{{< sql_syntax name="umount-table" >}}

```text
MOUNT TABLE [owner.]table_name [AS alias] IN DATABASE 'path';
UMOUNT TABLE alias IN DATABASE 'path';
```

[Table aliases and access](/dbms/backup/mount-table/)

## BACKUP POLICY {#policy}

{{< sql_syntax name="backup-policy" >}}

{{< sql_syntax name="backup-policy-actions" >}}

```text
CREATE BACKUP POLICY name
  ON {DATABASE [db_name] | TABLE [[db_name.]owner.]table_name}
  INTO {DISK | S3} = 'parent_path'
  {EVERY n unit [AT 'HH:MM:SS'] | CRON 'minute hour day month weekday'}
  [FULL EVERY n RUNS] [RETAIN n DAYS] [KEEP LAST n]
  [WITH (COMPRESSION = {NONE | LZ4}, PARALLEL = n)];
ALTER BACKUP POLICY name {ENABLE | DISABLE};
EXECUTE BACKUP POLICY name;
DROP BACKUP POLICY name;
```

[Schedules and retention rules](/dbms/backup/policy/) · SYS
