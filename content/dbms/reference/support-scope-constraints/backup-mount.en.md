---
type: docs
title: '19.6.8 Backup/Mount Support'
weight: 80
toc: true
aliases:
  - /dbms-8.9/reference/support-scope-constraints/backup-mount/
---

{{< dbms_since >}}

Backup saves data to files. Mount connects saved backup files to the database for querying.

## Support by Edition

| Feature | Standard | Cluster | Notes |
|------|:--------:|:-------:|------|
| Multiple logical databases | O | X | Standard Edition only |
| BACKUP DATABASE | O | O | Back up an entire database |
| BACKUP TABLE | O | O | Back up a specific table |
| MOUNT DATABASE | O | X | Not supported in Cluster Edition |
| UMOUNT DATABASE | O | X | Not supported in Cluster Edition |
| machadmin -r restore | O | X | Not supported in Cluster Edition |

`BACKUP DATABASE database_name INTO DISK` backs up one active logical database.
A full-instance image containing multiple active databases cannot be used as input to logical
`MOUNT` or `RESTORE DATABASE`. Querying a mounted database requires `USAGE` and table `SELECT`.
`USE` and writes are not supported.

## Backup Support by Table Type

| Table Type | BACKUP | Query After MOUNT | Notes |
|------------|:-----------:|:------------:|------|
| TAG tables | O | O | |
| LOG tables | O | O | |
| LOOKUP tables | O | O | |
| TRANSACTION tables | O | O | |
| VOLATILE tables | X | X | In-memory data cannot be backed up |


## Canonical References

- Syntax: [BACKUP · RESTORE · MOUNT](../../sql/syntax/backup-restore-mount-syntax/)
- Operations: [Backup, Restore, and Mount](../../../operations-configuration-recovery/backup-restore-mount/)

## Retention Schedule Preservation

{{< dbms_since "v8.9.0" >}}

A physical backup and restore include the original basis and the next scheduled time of a START AT
job.
When the next occurrence has passed by the time of the restore, it runs once and then returns to the
next future slot of the original cycle.
MOUNT does not run the retention worker. The existing restrictions on a logical RESTORE of an image
containing retention jobs stand as they are, and MOUNT does not upgrade the meta automatically.

See [schedule restoration and the verification procedure](../../../operations-configuration-recovery/backup-restore-mount/#retention-backup-schedule).
