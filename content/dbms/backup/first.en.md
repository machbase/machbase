---
type: dbms
title: "First restore · SALES"
weight: 10
toc: true
description: "Back up two readings and check a mount and a restored database."
nextstep: backup/scope
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Use SYS on a fresh lab instance without SALES, SALES_OLD or SALES_COPY. Read two historical rows and test writes in a separate database.

[Download the lab](/assets/dbms/backup/backup-lab.zip). Prepare an empty parent as the server OS account. If you change the path, change it in every script.

```bash
mkdir -p /backup/sales /backup/sensor /backup/server /backup/schedules
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-first.sql
```

In machsql -f scripts, keep each BACKUP statement on one line through its semicolon. Confirm SYS and stop before the next file if a step fails.

## 1. Save two rows and back up {#create}

Run the script or the SQL below once. Check each step before continuing.

[01-first.sql](/assets/dbms/backup/01-first.sql)

```sql
USE MACHBASEDB;
CREATE DATABASE SALES;
USE SALES;
CREATE LOG TABLE SENSOR (DEVICE VARCHAR(20), TEMP_C DOUBLE);
INSERT INTO SENSOR (_ARRIVAL_TIME, DEVICE, TEMP_C)
    VALUES (TO_DATE('2026-01-01 00:00:00'), 'pump01', 20);
INSERT INTO SENSOR (_ARRIVAL_TIME, DEVICE, TEMP_C)
    VALUES (TO_DATE('2026-01-02 00:00:00'), 'pump02', 22);
EXEC TABLE_FLUSH(SENSOR);
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SENSOR;
USE MACHBASEDB;
BACKUP DATABASE SALES INTO DISK = '/backup/sales/full';
SHOW BACKUP '/backup/sales/full';
VERIFY BACKUP '/backup/sales/full';
```

Expect two rows totaling 42. Confirm `BACKUP_SCOPE=DATABASE` and `BACKUP_TYPE=FULL` in the details.

## 2. Compare a mount and a restore {#compare}

[02-restore.sql](/assets/dbms/backup/02-restore.sql)

```sql
USE MACHBASEDB;
MOUNT DATABASE '/backup/sales/full' TO SALES_OLD;
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES_OLD.SYS.SENSOR;
UMOUNT DATABASE SALES_OLD;
RESTORE DATABASE SALES_COPY FROM DISK = '/backup/sales/full';
USE SALES_COPY;
INSERT INTO SENSOR VALUES ('test', 1);
EXEC TABLE_FLUSH(SENSOR);
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SENSOR;
USE MACHBASEDB;
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SALES.SYS.SENSOR;
```

| DB | N | TOTAL |
|---|---:|---:|
| SALES_OLD | 2 | 42 |
| SALES_COPY | 3 | 43 |
| SALES | 2 | 42 |

The alias is read-only. Writing to the restored DB leaves the original unchanged. Keep SALES and full for the [incremental lab](/dbms/backup/incremental/).
