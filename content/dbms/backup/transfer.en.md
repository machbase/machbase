---
type: dbms
title: "Copy backups and migrate servers"
weight: 160
toc: true
description: "Determine the copy boundary with COPY_PATH"
nextstep: backup/cleanup
---

{{< dbms_since "v9.0.0" >}} Standard Edition

As SYS run `SHOW BACKUP '/backup/sales/inc1';` and read **MANAGEMENT_STATE and COPY_PATH**. Disk and S3 share a format. No registration is needed after copying.

| State | Copy boundary |
|---|---|
| STANDALONE | Entire standalone full or range point |
| SHARED | Entire parent holding the original full and incremental points |
| INCOMPLETE | Stop and recover missing management data from a good copy |

1. Pause backups, deletion, reclaim and policies on the parent. Use an empty, non-overlapping destination.
2. Preserve paths and bytes including `.machbase/` and `.machbase-shared`. Publish each backup.manifest last after all other files.
3. Verify each retained point at the destination, then test a separate restore, restart and write.

## DISK → S3 {#copy}

AWS CLI example for COPY_PATH `/backup/sales`. Run only with an empty destination and no concurrent jobs.

```bash
src=/backup/sales
dst=s3://my-bucket/archive/sales
aws s3 cp "$src/" "$dst/" --recursive --exclude '*/backup.manifest' &&
  aws s3 cp "$src/" "$dst/" --recursive --exclude '*' --include '*/backup.manifest'
```

```sql
SHOW BACKUP 's3://my-bucket/archive/sales';
VERIFY BACKUP 's3://my-bucket/archive/sales/full';
VERIFY BACKUP 's3://my-bucket/archive/sales/inc1';
```

For S3 to disk or S3 to S3 adjust src and dst. Between disks, copy hidden files too into a private temporary directory and publish by renaming on the same filesystem. Across platforms verify permissions, case and external disk paths.

> Use **one managing server per location**. Other servers’ mounts and restores may be invisible. Never delete backup objects with expiration rules or stage file commands.
