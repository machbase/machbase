---
type: dbms
title: Mount a TRANSACTION backup and verify recovery
weight: 120
toc: true
description: Compare the live value 99.00 with the backup value 10.25 and check constraints, indexes, and numbering after restore.
nextstep: tables/transaction/constraints-errors-troubleshooting
aliases:
  - /dbms/rdb-table-usage/backup-restore-mount/
  - /dbms-9.0/rdb-table-usage/backup-restore-mount/
---

{{< dbms_since "v8.7.0" >}}

Two queries of the same order show 10.25 and 99.00. Deliberately changing the live value after
making a backup lets you verify which query is reading the value at backup time.

| What to verify | Method |
|---|---|
| Preserve backup files | Keep the completed `backup.manifest` and every parent in the incremental backup chain |
| Inspect historical data while the server runs | Use a [read-only mount](#backup-rdb) to query backup and live data separately |
| Test recovery on another server | Stop the destination server, which must have no database yet. Restore offline with `machadmin -r`. |
| Verify the restore | Also check [primary keys, unique indexes and automatic numbering](#verify-the-restored-data-ref) |

<a id="support-scope-backup-rdb"></a>

<a id="backup-and-restore-support-ref"></a>

<a id="backup-and-restore-support-ref-2"></a>

## Backup and restore support {#backup-and-restore-support}

| Operation | TRANSACTION behavior |
|---|---|
| BACKUP DATABASE | Includes persistent TRANSACTION data in the target scope |
| BACKUP TABLE | Backs up the specified table and required metadata |
| Incremental backup | Includes a complete TRANSACTION storage snapshot at that backup point |
| MOUNT DATABASE | Queries the backup read-only |
| Offline instance restore | Stop the server and use machadmin -r |
| Online logical database restore | Restore a supported logical backup with RESTORE DATABASE |

TRANSACTION data in an incremental backup includes a snapshot of the table storage. Do not estimate
its size by changed rows alone. Use the supported backup commands and avoid copying internal files
directly. Restoring a backup does not enable TRANSACTION tables in Cluster Edition.

<a id="backup-rdb"></a>
<a id="design-backup-mount-rdb"></a>

<a id="backup-and-mount-validation-ref"></a>

## Backup and mount validation {#backup-and-mount-validation}

Use SYS in a Standard Edition test environment. You need backup and mount privileges and filesystem
access on the server. Replace the server-side example path with a new, nonexistent path for each
run. Check its parent directory and available space. Keep existing backups intact.

```sql
CREATE TRANSACTION TABLE ch8_backup (
    id     LONG PRIMARY KEY,
    code   VARCHAR(32) NOT NULL,
    amount DECIMAL(18,2)
);
CREATE UNIQUE INDEX ch8_backup_code ON ch8_backup(code);
INSERT INTO ch8_backup VALUES (1, 'A', 10.25);
INSERT INTO ch8_backup VALUES (2, 'B', 20.50);

BACKUP TABLE ch8_backup INTO DISK = '/backup/ch8_table_20260907_a';
```

First check whether the backup finished. Change the live amount for row 1 to 99.00 **only after the backup succeeds**.
Mount the exact path used for the backup above.

```sql
UPDATE ch8_backup SET amount = 99.00 WHERE id = 1;
MOUNT DATABASE '/backup/ch8_table_20260907_a' TO ch8_bak;
```

After the mount succeeds, run the next two queries in order. If `ERR-02839` reports that `CH8_BAK`
cannot be found, check the mount result and alias. Removing the prefix would read only live data.

```sql
SELECT id, code, amount FROM ch8_bak.SYS.ch8_backup ORDER BY id;
SELECT id, code, amount FROM ch8_backup ORDER BY id;
```

The backup returns 10.25 and 20.50. Live data returns 99.00 and 20.50. A mounted query uses the
three-part name `mount_alias.owner.table_name`. If you used another owner account, replace SYS
with that owner.

Running `SELECT ... FROM ch8_backup` alone reads the current connection’s live table. Use the mount
name to verify the backup. The mount contains only tables included in the backup.

A mount supports read-only queries. You cannot use UPDATE or DDL on it. Finish verification, close
open cursors and unmount.

```sql
UMOUNT DATABASE ch8_bak;
DROP TABLE ch8_backup;
```

This cleanup removes only the practice table and mount. Manage the remaining backup directory separately
under your retention policy.

<a id="verify-the-restored-data-ref"></a>

## Verify the restored data {#verify-the-restored-data}

In an isolated restore environment, verify owners, row counts, business keys, monetary totals, and
representative JSON values. Check retained PRIMARY KEY/UNIQUE INDEX definitions, required
privileges, and application COMMIT/ROLLBACK flows. Mounted read-only validation does not establish
that restored writes work.

Online RESTORE DATABASE follows logical-backup and target-database requirements. Distinguish it from
a complete instance image containing multiple databases. Offline restore replacing an existing
instance and REPLACE are outside this exercise. Check privileges, downtime, and target-replacement
requirements in [Restore Syntax](/dbms/sql/syntax/backup-restore-mount-syntax/) and
[Operational Procedures](/dbms/operations/admin/backup-restore-mount/) before
executing them separately.

For business consistency across tables, do not rely on backup-command success alone. Define
write-pausing procedures, the business reference point, and cross-table validation criteria
together.
