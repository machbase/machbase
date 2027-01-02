---
type: dbms
title: "Automatic backup policies"
weight: 180
toc: true
description: "Schedule runs, full backups and retention"
nextstep: backup/monitor
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS registers schedules and retention. Use a fresh test directory. The example runs once manually and then pauses scheduling.

[07-policy.sql](/assets/dbms/backup/07-policy.sql)

```sql
USE MACHBASEDB;
CREATE BACKUP POLICY SALES_DAILY ON DATABASE SALES INTO DISK = '/backup/schedules' EVERY 1 DAY AT '02:00:00' FULL EVERY 7 RUNS RETAIN 30 DAYS KEEP LAST 7 WITH (COMPRESSION = LZ4, PARALLEL = 4);
EXECUTE BACKUP POLICY SALES_DAILY;
SHOW BACKUP POLICIES;
SHOW BACKUP '/backup/schedules/SALES_DAILY';
ALTER BACKUP POLICY SALES_DAILY DISABLE;
```

{{< dbms-lab "policy" "Calculate backup runs and retained points" >}}

## Schedule and retention {#schedule}

- EVERY takes a positive integer and SECOND, MINUTE, HOUR or DAY. AT is for DAY only. The creation session’s UTC offset stays fixed through daylight saving changes. Only the latest missed run is caught up.
- FULL EVERY 7 RUNS normally makes full backups on successes 1, 8 and 15. Omission means all full. A lost base or tracking gap may force a full backup. Check BACKUP_TYPE.
- Keep points in the last 30 days **or** the last seven successes. Only older points outside both qualify. With neither rule there is no pruning. Protect active points, the latest success, other policies and manual backups.

## S3 · CRON {#cron}

These are separate live schedules. Verify VAULT, paths and capacity before running only the one you need.

```sql
USE MACHBASEDB;
CREATE BACKUP POLICY WEEKLY_SERVER ON DATABASE INTO S3 = '@SYS.VAULT/server' CRON '0 3 * * 0' RETAIN 30 DAYS;
CREATE BACKUP POLICY SENSOR_HOURLY ON TABLE SALES.SYS.SENSOR INTO S3 = '@SYS.VAULT/sensor' EVERY 1 HOUR FULL EVERY 24 RUNS KEEP LAST 48;
```

CRON orders minute, hour, day, month and weekday. The first runs Sunday (0 or 7) at 03:00. Restricted day and weekday match with OR. ON TABLE with two parts means owner.table. Use three parts across DBs.

## ENABLE / DISABLE / DROP {#manage}

```sql
ALTER BACKUP POLICY SALES_DAILY ENABLE;
ALTER BACKUP POLICY SALES_DAILY DISABLE;
DROP BACKUP POLICY SALES_DAILY;
```

EXECUTE counts toward success and retention without moving the schedule. Disabled policies cannot run manually. Enabling preserves the count and computes the next time. DROP removes the schedule only. Recreating its name does not prune earlier backups.

## Path length {#length}

Allow up to 1,024 UTF-8 bytes for the absolute disk path or S3 key including point and image names. Incremental schedules reserve 149 bytes for management files, leaving 875 through the policy name. The S3 point URI including the bucket must also fit 1,024 bytes. Count the resolved stage path.
