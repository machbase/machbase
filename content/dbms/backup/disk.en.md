---
type: dbms
title: "Disk paths and permissions"
weight: 30
toc: true
description: "Dedicated directories, path restrictions and grants"
nextstep: backup/s3
---

{{< dbms_since "v9.0.0" >}} Standard Edition

The server resolves absolute paths or paths relative to its **database directory**. In `/backup/sales/full` the point is full. Allow the server account to list, read and write its parent /backup/sales.

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/disk01';
```

- Avoid drive roots, traversal, symbolic links and data directories. With `STAGE_HOME=/data/stage`, /data/full is rejected because its parent contains managed storage. Use `/data/backups/full`.
- Point names exclude `/ \ : % ? # @`, control characters and trailing spaces or periods. Reserve `.machbase` and `.machbase-shared` for the server.

## SQL privileges {#grants}

| Operation | Required rights |
|---|---|
| INSTANCE | MACHBASEDB · BACKUP |
| DATABASE | BACKUP on the selected DB |
| TABLE | BACKUP + SELECT, also CONNECT for a user DB |
| MOUNT | MACHBASEDB · MOUNT |
| SHOW · VERIFY · RESTORE · DROP BACKUP · RECLAIM · POLICY | SYS |

```sql
GRANT BACKUP ON DATABASE SALES TO BACKUP_USER;
GRANT MOUNT ON MACHBASEDB TO BACKUP_USER;
```

Grant only required rights to existing users. BACKUP on MACHBASEDB permits an instance backup. Check [S3 access](/dbms/backup/s3/) separately.
