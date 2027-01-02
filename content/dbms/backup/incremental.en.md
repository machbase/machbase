---
type: dbms
title: "Incremental backups · AFTER"
weight: 70
toc: true
description: "Save changes under the same parent and compare points."
nextstep: backup/range
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Add a row to SALES from the [first exercise](/dbms/backup/first/). Use distinct siblings on the **same medium under the same physical parent**.

[03-incremental.sql](/assets/dbms/backup/03-incremental.sql)

```sql
USE SALES;
INSERT INTO SENSOR (_ARRIVAL_TIME, DEVICE, TEMP_C)
    VALUES (TO_DATE('2026-01-03 00:00:00'), 'pump03', 24);
EXEC TABLE_FLUSH(SENSOR);
USE MACHBASEDB;
BACKUP DATABASE SALES AFTER '/backup/sales/full' INTO DISK = '/backup/sales/inc1';
VERIFY BACKUP '/backup/sales/inc1';
SHOW BACKUP '/backup/sales/inc1';
MOUNT DATABASE '/backup/sales/inc1' TO SALES_INC;
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES_INC.SYS.SENSOR;
UMOUNT DATABASE SALES_INC;
```

| Point | Rows | Total |
|---|---:|---:|
| full | 2 | 42 |
| inc1 | 3 | 66 |

## Choose the next base {#base}

- Use a published full or incremental point. Match the instance, scope, source IDs and change-tracking generation. Start a new full backup after recreation or a tracking gap.
- You can branch from one point. The first incremental adds management data under `.machbase/`. Each point references objects directly. Distinguish [point deletion](/dbms/backup/cleanup/) from [copy scope](/dbms/backup/transfer/).
- S3 checks the base objects. Restart, relocation or changed ETags can require rereading the entire base even for a small upload.
