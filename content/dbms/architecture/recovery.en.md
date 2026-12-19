---
type: dbms
toc: true
title: Back up, restore, or mount?
weight: 60
description: Reading historical data and returning an entire service to an earlier state require different procedures.
---

{{< dbms-figure "backup" >}}

| Goal | Method | Check |
|---|---|---|
| Query a past measurement period | MOUNT a supported backup in read-only mode | Alias and time range |
| Recover the entire service | Restore a full backup or a valid incremental chain to a separate location | Version, parent backups, schema, row counts, and totals |
| Share data with an external analytics team | [COPY TO FILE](/dbms/files/export/) | Selected columns, data types, and output file |
| Reduce raw data while retaining statistics | [ROLLUP](/dbms/tables/rollup/) and [retention policies](/dbms/operations/admin/policy-data-retention/) | Gaps in aggregates and whether source records can be reconstructed |

## How far back can you recover? {#how-far-back-can-you-recover}

Decide how much data you can afford to lose and check that backups can run at shorter intervals. Include time to start the instance, verify query results, and switch the application over, as well as time to restore the image. A recent backup file name alone does not establish recoverability. Use the [restore verification exercise](/dbms/cookbook/check-restore/) to compare results against the original data.

[Backup syntax](/dbms/sql/syntax/backup-restore-mount-syntax/) · [Supported combinations](/dbms/reference/support-scope-constraints/backup-mount/) · [Troubleshoot restoration](/dbms/troubleshooting/recovery-backup/)
