---
type: dbms
title: "Mount a table"
weight: 130
toc: true
description: "Compare a table with its historical copy"
nextstep: backup/online
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Run in SALES after [the incremental lab](/dbms/backup/incremental/). Expect two rows in the old SENSOR and three today. Both database and table images work.

[05-mount-table.sql](/assets/dbms/backup/05-mount-table.sql)

```sql
USE SALES;
MOUNT TABLE SYS.SENSOR AS SENSOR_OLD IN DATABASE '/backup/sales/full';
SELECT COUNT(*) FROM SENSOR_OLD;
SELECT COUNT(*) FROM SYS.SENSOR;
UMOUNT TABLE SENSOR_OLD IN DATABASE '/backup/sales/full';
USE MACHBASEDB;
```

- SYS.SENSOR is inside the backup. Omitting AS uses the original name. Choose a different alias if it collides.
- **Only the mounting user** can read the alias in that DB, even without SELECT on the live table. Control both mount and storage privileges.
- Copy rows with INSERT SELECT. No modification, dropping, rebackup or persistent view references are allowed. Before account removal or DB replacement, unmount in the same DB with the same path.
