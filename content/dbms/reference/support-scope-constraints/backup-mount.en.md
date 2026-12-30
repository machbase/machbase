---
type: dbms
title: "Backup, restore, and mount support"
weight: 80
toc: true
description: "Choose a backup image for the task, whether you need to restore an instance, recover one logical database, or inspect a sample of the data."
aliases:
  - /dbms-9.0/reference/support-scope-constraints/backup-mount/
---

{{< dbms_since >}}

To look up one record from last month, keep the production database in place and mount a supported image read-only. To restore service after an instance failure, prepare a separate restore target and the required chain of backups, then verify the restored data.

1. In the edition table below, check both **the server that creates the backup and the server that will read it**.
2. Check the [image type](#image-type) to see whether it covers a whole database or a particular table and up to which point in time.
3. If the [physical formats](/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta) differ, avoid mounting or restoring directly. Consider a [logical export](/dbms/operations/install/upgrade/#storage-format-migration) on a version that supports the original format.

{{< dbms-path "Choose a recovery path" "Preserve the source" "Identify the image" "Check editions" "Test in isolation" >}}

## Support by edition {#support-by-edition}

| Feature | Standard | Cluster | Notes |
|------|:--------:|:-------:|------|
| Multiple logical databases | O | X | Standard Edition from 8.7.0 |
| BACKUP DATABASE | O | O | Back up an entire database |
| BACKUP TABLE | O | O | Back up a specific table |
| MOUNT DATABASE | O | X | Not supported in Cluster Edition |
| UMOUNT DATABASE | O | X | Not supported in Cluster Edition |
| `RESTORE DATABASE` | O | X | Standard Edition from 8.7.0, for supported logical backups |
| Restore with `machadmin -r` | O | X | Restore an instance to an empty physical database path. |

### How to use each backup image {#image-type}

{{< dbms_since "v9.0.0" >}} Standard Edition

Logical restores retain the instance’s current stages and grants. Full restores start with empty personal and Internal storage and disabled External stages. Preserve files separately. Mounts block file access. [Restore checklist](/dbms/stage/restore/#verify)

The following options apply to Standard. Cluster backup support by itself does not make the Standard-only mount and restore commands below valid for the same image.

| Backup you have | Available procedure | Precautions |
|---|---|---|
| Full instance backup | `machadmin -r` | An image with multiple active databases cannot be used for logical restore or mounting. |
| `BACKUP DATABASE database_name INTO DISK` | Logical restore of one active database or a supported mount | Only SYS can perform the logical restore. Grant object privileges again afterward. |
| `BACKUP TABLE` | Run `MOUNT DATABASE`, then query selected data. | `machadmin -r` cannot restore a table image. |
| Incremental chain | Keep the base full backup and all parent increments. Specify the final path. | Check that no intermediate parent is missing. |
| Time-range TAG backup in 9.0 Standard | Restore or mount a database-level image. Mount a table-level image. | An incremental TAG backup based on a time-range image raises `ERR-01654`. |

To read mounted data, an ordinary user needs `USAGE` on the mounted database and `SELECT` on the target table. You cannot switch to it with `USE` or write to it. Qualify reads with the mount alias as `alias.owner.table`.

**For a read-only check, do not delete the original database.** Stop if the target already has a physical database or the backup chain is incomplete. See the [restore failure checklist](/dbms/troubleshooting/recovery-backup/#restore-failed) for the information you need.

## Backup support by table type {#backup-support-by-table-type}

First check that the edition supports the operation in the first table. “Query after MOUNT” below applies to mountable Standard images.

| Table Type | BACKUP support | Query after MOUNT | Notes |
|------------|:-----------:|:------------:|------|
| TAG tables | O | O | |
| LOG tables | O | O | |
| LOOKUP tables | O | O | |
| TRANSACTION tables | O | O | |
| VOLATILE tables | X | X | In-memory data rows are excluded from backup and mounting. |

When the server restarts, a VOLATILE table retains its definition but loses its rows. Plan [how to rebuild its state from the source](/dbms/tables/volatile/operations-lifecycle/).

A time-range backup and the final incremental image have **different expected results**. In the [restore verification exercise](/dbms/cookbook/check-restore/), the January image yields 2 rows totaling 21. The later full and incremental backups yield 4 rows totaling 46. If the results differ, first check the image type and end time you restored, and keep the source intact.


<a id="procedures-by-task-ref"></a>

## Procedures by task {#procedures-by-task}

- [BACKUP, RESTORE and MOUNT syntax and prerequisites](/dbms/sql/syntax/backup-restore-mount-syntax/)
- [From a TAG time-range backup to full and incremental recovery](/dbms/operations/admin/backup-restore-mount/#backup-practice)
- [Verify restored TRANSACTION data and unique keys](/dbms/tables/transaction/backup-restore-mount/)

## Retention schedule preservation {#retention-schedule-preservation}

{{< dbms_since "v9.0.0" >}}

A physical backup and restore include the original basis and the next scheduled time of a START AT job. When the next occurrence has passed by the time of the restore, it runs once and then returns to the next future slot of the original cycle. MOUNT does not run the retention worker. The existing restrictions on a logical RESTORE of an image containing retention jobs stand as they are, and MOUNT does not upgrade the meta automatically.

See [schedule restoration and the verification procedure](/dbms/operations/admin/backup-restore-mount/#retention-backup-schedule).
