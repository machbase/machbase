---
type: dbms
title: "Instance, database or table"
weight: 20
toc: true
description: "Naming rules and supported table types"
nextstep: backup/disk
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-lab "backup" "Build a backup statement" >}}

Each command needs a fresh destination. In the default DB, omitting the name includes all active databases, users, grants, catalogs, policy and stage definitions. Deleted databases, temporary objects, mounts and stage files are excluded.

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/full';
BACKUP DATABASE SALES INTO DISK = '/backup/sales/another';
```

## Select one table {#table}

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR INTO DISK = '/backup/sensor/full';
USE MACHBASEDB;
```

Manual TABLE backup looks in the current DB and defaults to the executing user. Switch with USE first. Only the policy form accepts `database.owner.table`.

- LOG, TAG, KEYVALUE, LOOKUP and TRANSACTION are supported. TAG includes metadata and static rollup results. Preserve separate custom rollup result tables independently.
- Internal tables, views, VOLATILE and mounted aliases cannot be backed up separately. DB images preserve only VOLATILE definitions.
