---
type: dbms
title: "Online database restore"
weight: 140
toc: true
description: "Create a user database, map owners or replace a database"
nextstep: backup/offline
---

{{< dbms_since "v9.0.0" >}} Standard Edition

As SYS restore [the incremental point](/dbms/backup/incremental/) to a fresh user DB. Even a MACHBASEDB-only image must restore into a user DB. Table and instance images are ineligible.

```sql
USE MACHBASEDB;
RESTORE DATABASE SALES_TEST FROM DISK = '/backup/sales/inc1';
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES_TEST.SYS.SENSOR;
```

Expect three rows totaling 66. The restored database supports independent reads and writes. Check accounts and grants.

SYS performs online restore. Database and object grants of a user DB attach to the restored target. Restoring MACHBASEDB as a user DB preserves object grants but excludes server administration privileges. Test access as the application user.

## Online restore restrictions {#limits}

Plan [instance recovery](/dbms/backup/offline/) if any condition applies.

- Attached RETENTION policy or LOG index of type KEYWORD
- Cross-database views
- AUTO_INCREMENT or LOOKUP PROPERTY(SEQUENCE=1). This prevents reuse of numbers issued to deleted rows.

## Mapping and replacement {#replace}

Owners and grantees must exist. Append `REMAP OWNER APP_USER TO TEST_USER` after the path as needed. Repeat mappings without conflicting grants. [Stage references](/dbms/stage/restore/) require matching registration IDs and generations.

> **REPLACE removes existing target data and grants.** Verify a separate backup, end sessions and work, then set the target READ ONLY from another DB. Put REPLACE last.

```sql
-- ALTER DATABASE SALES_TEST READ ONLY;
-- RESTORE DATABASE SALES_TEST FROM DISK = '/backup/sales/inc1' REPLACE;
```
