---
type: dbms
title: "Time-range backups"
weight: 80
toc: true
description: "Inclusive bounds and table-specific time keys"
nextstep: backup/options
---

{{< dbms_since "v9.0.0" >}} Standard Edition

After the [incremental exercise](/dbms/backup/incremental/) use the same time zone. Both endpoints are inclusive and the end must be later. Expect the midnight rows of January 2 and 3, totaling 46.

[04-range.sql](/assets/dbms/backup/04-range.sql)

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR FROM TO_DATE('2026-01-02 00:00:00') TO TO_DATE('2026-01-03 00:00:00') INTO DISK = '/backup/sensor/range01';
VERIFY BACKUP '/backup/sensor/range01';
MOUNT TABLE SYS.SENSOR AS SENSOR_RANGE IN DATABASE '/backup/sensor/range01';
SELECT COUNT(*) AS N, SUM(TEMP_C) AS TOTAL FROM SENSOR_RANGE;
UMOUNT TABLE SENSOR_RANGE IN DATABASE '/backup/sensor/range01';
USE MACHBASEDB;
```

| Type | Included rows |
|---|---|
| LOG | `_ARRIVAL_TIME` |
| TAG / KEYVALUE | BASETIME / DATETIME |
| TAG · BASEDISTANCE | All distances |
| LOOKUP / TAG METADATA | Entire snapshot |
| TRANSACTION | Entire committed snapshot |

An end of 23:59:59 excludes subsequent fractions. The range filters mounted or restored rows. Physical files may contain other bytes. No table type supports combining a range with AFTER or using a range image as a base.
