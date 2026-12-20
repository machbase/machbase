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
> GRANT MOUNT  ON DATABASE MACHBASEDB TO user_name;
> ```

---

## BACKUP {#backup}

{{< sql_syntax name="backup" >}}

{{< sql_syntax name="incremental" >}}

### Logical database backup {#logical-database-backup}

{{< dbms_since "v8.7.0" >}}

On Standard Edition, specify one active logical database. To restore just the history from factory A into a new database, for instance, specify the source `factory_a`.

```sql
backup_logical_database_stmt ::=
    'BACKUP DATABASE' database_name
    [ 'FROM' datetime_expr 'TO' datetime_expr ]
    'INTO DISK' '=' 'backup_path'
```

```sql
BACKUP DATABASE factory_a INTO DISK = '/backup/factory_a_20260806';
```

A full instance image containing multiple active databases cannot serve as input to a logical `MOUNT` or `RESTORE DATABASE`. Do not append `AFTER` to a database name as in `BACKUP DATABASE factory_a AFTER ...`. For incremental backups, use the separate syntax below.

### Full backup {#full-backup}

```sql
backup_database_stmt ::=
    'BACKUP DATABASE INTO DISK' '=' 'backup_path'
```

Check the current connection's database and backup scope before running the command. The server can remain online during backup. The examples below use absolute and relative paths. Choose one of the two methods.

```sql
-- Full backup to an absolute path
BACKUP DATABASE INTO DISK = '/backup/machbase_20240101';

-- Relative path (under $MACHBASE_HOME/dbs)
BACKUP DATABASE INTO DISK = 'backup_20240101';
```

- An existing `backup_path` causes an error. Use a unique name, for example including a date.
- Wait for the command to return after backup completes. Omit `IMPORT MODE`.

### Incremental backup {#incremental-backup}

```sql
backup_incremental_stmt ::=
    'BACKUP DATABASE AFTER' 'previous_backup_path'
    'INTO DISK' '=' 'backup_path'
```

Pass the directory path of a previous full or incremental backup as a string to `AFTER`. An LSN number is invalid. Retain all previous backups needed for the restore. Storage behavior varies by table type. Even an incremental image includes a complete snapshot of the TRANSACTION store at backup time. When sizing the backup, allow for that snapshot rather than just the changed rows. [Verify a TRANSACTION backup](/dbms/tables/transaction/backup-restore-mount/) compares queries against the backup and current data.

```sql
-- Incremental backup after the full backup
BACKUP DATABASE AFTER '/backup/machbase_20240101'
INTO DISK = '/backup/incr_20240102';
```

### Time-Range backup {#time-range-backup}

```sql
backup_period_stmt ::=
    'BACKUP DATABASE'
    'FROM' datetime_expr 'TO' datetime_expr
    'INTO DISK' '=' 'backup_path'
```

The server selects rows using `BASETIME` for TAG and `_ARRIVAL_TIME` for LOG. In this example, the range can include a row recorded at the end time, midnight on February 1. If you need January only, compare the precision of the endpoint with the actual timestamps. The end time must be strictly later than the start.

```sql
BACKUP DATABASE
FROM TO_DATE('2024-01-01','YYYY-MM-DD')
TO   TO_DATE('2024-02-01','YYYY-MM-DD')
INTO DISK = '/backup/period_jan';
```

{{< dbms_since "v9.0.0" >}}

In Standard, a start time of 1970-01-01 00:00:00 UTC excludes rows at that exact instant. Using a time-range backup that contains TAG data, or an incremental image in its chain, as the parent of another incremental backup raises `ERR-01654`. See [Time ranges and incremental backup chains](/dbms/operations/admin/backup-restore-mount/#backup-period).

### Table backup {#table-backup}

```sql
backup_table_stmt ::=
    'BACKUP TABLE' table_name
    [ 'FROM' datetime_expr 'TO' datetime_expr | 'AFTER' 'previous_backup_path' ]
    'INTO DISK' '=' 'backup_path'
```

Back up a specific table and inspect the image with `MOUNT DATABASE`. A table backup cannot be passed to `machadmin -r`. The [TAG time-range example](/dbms/operations/admin/backup-restore-mount/#backup-practice) shows how only two of the three original rows remain.

```sql
BACKUP TABLE sensor_log INTO DISK = '/backup/sensor_log_20240101';
```

---

## RESTORE {#restore}

{{< sql_syntax name="restore" >}}

{{< dbms_since "v8.7.0" >}} **Restore a logical database in Standard Edition**

Restore a named logical database while the server is running. Restoring under a new name keeps the current data available for comparison. Run the next two examples separately.

```sql
restore_database_stmt ::=
    'RESTORE DATABASE' database_name 'FROM DISK' '=' 'backup_path'
    [ 'REMAP OWNER' old_owner 'TO' new_owner ] ...
    [ 'INCLUDING STAGES' ]
    [ 'REPLACE' ]
```

{{< dbms_since "v9.0.0" >}} **INCLUDING STAGES**

Stages are disabled by default when restoring into another logical database. SYS should specify `INCLUDING STAGES` only after checking external locations, profiles and accounts. Place it after all `REMAP OWNER` clauses and before `REPLACE`. [Verify the enabled flag](/dbms/files/stage/operations/#restore)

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

Only SYS can run `RESTORE DATABASE`. Unsupported objects or ownership conflicts can cause the entire restore to fail. Database and table privileges do not carry over automatically. After a successful restore, grant only the privileges required and verify query results from the application account.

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

Keep the full backup and every incremental backup in the chain. Verify with `machadmin -e` that the target server is down. Use **the same empty target required for a full restore** and run the single command below. Do not apply the backups individually starting from the full backup.

```bash
machadmin -r /backup/incr_20240103
```

Run `machadmin -u` only after checking the exit code and confirming a successful restore. If an intermediate backup is missing or errors remain, stop and check the most recent verified chain. See the [full and incremental backup exercise and results](/dbms/operations/admin/backup-restore-mount/#backup-practice).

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

```sql
mount_database_stmt ::=
    'MOUNT DATABASE' 'backup_database_path' 'TO' mount_name
```

Mount a single-catalog backup in read-only mode while the server is running. You cannot switch to the mounted database with `USE`. The two examples use absolute and relative paths with the same alias. Run only one.

- For `backup_database_path`, supply the path to the backup directory created with DISK.
- `mount_name` is the alias for the read-only backup. Choose a name distinct from active databases and other mounts.

```sql
-- Mount an absolute path
MOUNT DATABASE '/backup/machbase_20240101' TO backup_db;

-- Relative path (under $MACHBASE_HOME/dbs)
MOUNT DATABASE 'machbase_20240101' TO backup_db;
```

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

| Item | Description |
|------|------|
| Writes to mounted databases | Unavailable (read-only) |
| Mounting IBFILE backups | Unavailable. Only DISK backups can be mounted. |
| Version compatibility | Backup and current server metadata versions must be compatible |
| TAG time-range image | In 9.0 Standard, `BACKUP DATABASE FROM … TO` images support offline restore. Inspect `BACKUP TABLE` images by mounting them. |
| Cluster Edition | Multiple logical databases, MOUNT/UMOUNT, and `machadmin -r` are unsupported |

---

## Related documentation {#related-documentation}

- [Choose a backup image and verify recovery](/dbms/operations/admin/backup-restore-mount/)
- [Grant backup and mount privileges with GRANT/REVOKE](/dbms/sql/syntax/user-auth-syntax/#grant-revoke)
