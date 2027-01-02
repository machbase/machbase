---
type: dbms
title: "Inspect points · SHOW BACKUP"
weight: 100
toc: true
description: "Distinguish job history, directory listings and image details"
nextstep: backup/verify
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Connect as SYS. Without a path you see this server’s history. A path reads storage directly, including images copied from other servers.

```sql
SHOW BACKUP;
SHOW BACKUP '/backup/sales';
SHOW BACKUP '/backup/sales/inc1';
SHOW BACKUP POLICIES;
```

| Input | Result |
|---|---|
| sales | Published children one level down, excluding pending and deleted points |
| sales/inc1 | Details when backup.manifest exists. Corrupt manifests raise an error |
| POLICIES | Schedules and state |

## Read the details {#detail}

- `BACKUP_SCOPE` (INSTANCE / DATABASE / TABLE), `BACKUP_TYPE` (FULL / INCREMENTAL / RANGE), `DATABASE_NAME`, `OWNER_NAME`, `TABLE_NAME`
- `CREATED_TIME`, `FROM_TIME`, `TO_TIME` · creation and range boundaries
- `BACKUP_UUID` and `SOURCE_UUID` identify the point and source. `BASE_BACKUP` and `FIRST_BACKUP` identify its direct base and original full point.
- `LOGICAL_SIZE`, `WRITTEN_SIZE`, `REUSED_SIZE` · logical, newly written and reused bytes
- [MANAGEMENT_STATE · COPY_PATH](/dbms/backup/transfer/)

Reprepare statements when a path changes from a parent to a point because the result columns change. Listing does not prove integrity.
