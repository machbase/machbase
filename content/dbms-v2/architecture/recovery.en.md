---
type: dbms-v2
toc: true
title: Back up, restore, or mount?
weight: 60
description: Reading historical data and returning an entire service to an earlier state require different procedures.
---

{{< v2-figure "backup" >}}

| Goal | Method | Check |
|---|---|---|
| Query a past measurement period | MOUNT a supported backup in read-only mode | Alias and time range |
| Recover the entire service | Restore a full backup or a valid incremental chain to a separate location | Version, parent backups, schema, row counts, and totals |
| Share data with an external analytics team | [COPY TO FILE](/dbms-v2/files/export/) | Selected columns, data types, and output file |
| Reduce raw data while retaining statistics | [ROLLUP](/dbms-v2/tables/rollup/) and [retention policies](/dbms-v2/operations/admin/policy-data-retention/) | Gaps in aggregates and whether source records can be reconstructed |

## How far back can you recover? {#how-far-back-can-you-recover}

Decide how much data you can afford to lose and check that backups can run at shorter intervals. Include time to start the instance, verify query results, and switch the application over, as well as time to restore the image. A recent backup file name alone does not establish recoverability. Use the [restore verification exercise](/dbms-v2/cookbook/check-restore/) to compare results against the original data.

[Backup syntax](/dbms-v2/sql/syntax/backup-restore-mount-syntax/) · [Supported combinations](/dbms-v2/reference/support-scope-constraints/backup-mount/) · [Troubleshoot restoration](/dbms-v2/troubleshooting/recovery-backup/)
