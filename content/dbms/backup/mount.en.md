---
type: dbms
title: "Mount a database"
weight: 120
toc: true
description: "Query past data through an alias"
nextstep: backup/mount-table
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Mount a database or table image under a read-only alias. Instance images are excluded. Do not append backup.manifest or objects/ to the path.

```sql
MOUNT DATABASE '/backup/sales/inc1' TO SALES_OLD;
SELECT DEVICE, TEMP_C FROM SALES_OLD.SYS.SENSOR ORDER BY DEVICE;
UMOUNT DATABASE SALES_OLD;
```

In addition to MOUNT, other users need USAGE and SELECT. Run these grants as SYS while the alias is mounted. Unmounting removes them.

```sql
GRANT USAGE ON DATABASE SALES_OLD TO BACKUP_USER;
GRANT SELECT ON TABLE SALES_OLD.SYS.SENSOR TO BACKUP_USER;
```

- Query alias.owner.table without USE. Views that refer to other databases cannot be read.
- S3 rechecks the mounting user’s READ even for cached data. Revocation can block queries by SYS too.
- Both mount types survive disconnection but require remounting after server restart. Close cursors before unmounting.
