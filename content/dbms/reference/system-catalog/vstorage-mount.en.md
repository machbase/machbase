---
type: dbms
title: "V$STORAGE_MOUNT_DATABASES and mounted backups"
weight: 50
toc: true
description: "Distinguish the original database from the backup alias. Check the data range, backup time, and query privileges."
nextstep: operations/admin/backup-restore-mount
aliases:
  - /dbms-9.0/reference/system-catalog/vstorage-mount/
---

[V$BACKUP_*](/dbms/reference/system-catalog/backup/) · [SHOW BACKUP](/dbms/backup/show/) · [MOUNT TABLE](/dbms/backup/mount-table/)

If a January backup shows February readings, you may be reading the original database. Check the **mount alias**, backup path and data range first. In the [time-range backup exercise](/dbms/operations/admin/backup-restore-mount/#backup-practice), the same table has 3 rows in the source and 2 in the January image.

{{< dbms_since >}}

`V$STORAGE_MOUNT_DATABASES` lists **read-only backups that are currently mounted**. Files that remain on disk do not appear here until you mount them.

| Information to find | Where to look |
|---|---|
| Which backup did I open? | Compare `MOUNTDB` and `PATH` together. |
| Range of measurements in the backup | Check `DB_BEGIN_TIME` and `DB_END_TIME` for the range, then query the actual rows. |
| When the backup operation ran | `BACKUP_BEGIN_TIME`, `BACKUP_END_TIME` |
| Distinguish the source database from the mounted image. | `KIND` and `ACCESS_MODE` in [V$DATABASES](/dbms/reference/system-catalog/virtual/#vdatabases) |
| Why the mount failed | Operation state and error in [V$DATABASE_OPERATIONS](/dbms/reference/system-catalog/virtual/#vdatabase_operations), plus the server logs |

## Column {#column}

| Column | Type | Description |
|---|---|---|
| `NAME` | VARCHAR | Backup database name |
| `PATH` | VARCHAR | Original backup image path |
| `BACKUP_TBSID` | LONG | Backup tablespace identifier |
| `BACKUP_SCN` | LONG | backup SCN |
| `MOUNTDB` | VARCHAR | Database alias specified for MOUNT |
| `DB_BEGIN_TIME` | VARCHAR | Start timestamp of backup data |
| `DB_END_TIME` | VARCHAR | End timestamp of backup data |
| `BACKUP_BEGIN_TIME` | VARCHAR | Backup operation start timestamp |
| `BACKUP_END_TIME` | VARCHAR | Backup operation end timestamp |
| `FLAG` | INTEGER | Internal status flags. Do not infer their meaning |

## Query {#query}

```sql
SELECT NAME, PATH, MOUNTDB,
       DB_BEGIN_TIME, DB_END_TIME,
       BACKUP_BEGIN_TIME, BACKUP_END_TIME
  FROM V$STORAGE_MOUNT_DATABASES
 ORDER BY MOUNTDB;
```

In 9.0 Standard, use the following filter to inspect the logical database information for currently accessible mounts.

```sql
SELECT database_id, source_database_id, name, kind, access_mode, can_use, state
FROM v$databases
WHERE kind = 'MOUNTED'
ORDER BY database_id;
```

Expect zero rows when no image is mounted. Query mounted objects as `alias.owner.table`. Ordinary users need both `USAGE` on the mounted database and `SELECT` on the target table. Mounting a backup and reading an already mounted table require separate privileges. See [Privileges by task](/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database).

## MOUNT and query example {#mount-and-query-example}

This example requires a recoverable backup image on the server host containing a table `TARGET_TABLE` owned by `SYS`. Replace the path, owner and table name with those in your backup. First check that `BACKUP_CHECK` is absent from the [current mount list](#query). If the alias is in use, choose another one and use it consistently in the following three statements.

```sql
MOUNT DATABASE '/data/backup/sc15_snapshot' TO backup_check;
```

After a successful mount, compare `MOUNTDB` and `PATH` in the list above. If mounting fails, stop here. `ERR-02839` means the specified alias cannot be found.

```sql
SELECT *
  FROM backup_check.sys.target_table
 LIMIT 10;
```

The query above shows up to 10 sample rows. Check the total count and time range separately using [Backup verification](/dbms/cookbook/check-restore/). After reading all results, unmount only the image you just attached. Verify that its alias has disappeared from the list.

```sql
UMOUNT DATABASE backup_check;
```

Unmounting leaves the backup files intact. For all required privileges and conditions, see [BACKUP/RESTORE/MOUNT syntax](/dbms/sql/syntax/backup-restore-mount-syntax/).
