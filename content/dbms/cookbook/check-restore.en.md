---
type: dbms
toc: true
title: Verify restored sensor history and SQL NULLs in JSON columns
weight: 250
description: Check the readings for the backed-up interval and make sure SQL NULLs survived the restore, even after the command reports success.
nextstep: cookbook
---

[First backup](/dbms/backup/first/) · [Scope selection](/dbms/backup/scope/) · [Schedules](/dbms/backup/policy/)

{{< dbms_since "v9.0.0" >}} Standard

{{< dbms-figure "backup" >}}

## Inputs and prerequisites {#inputs-and-prerequisites}

Have the original counts and sums from the [isolated backup exercise](/dbms/operations/admin/backup-restore-mount/#backup-practice) ready. Connect to the separate home and run these queries only after successfully restoring the incremental backup whose parent was a full backup.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms/cookbook/check-restore.sql)

```sql
SELECT COUNT(*), SUM(value) FROM sensor_tag;
SELECT COUNT(*) FROM ZZ_J WHERE id = 1 AND j IS NULL;
SELECT COUNT(*), COUNT(j) FROM ZZ_J;
```

## Reading the result {#reading-the-result}

| Check | Expected result from full and incremental images |
|---|---|
| Sensor records | 4 rows, sum 46 |
| Rows with ID 1 and SQL NULL in the JSON column | 1 row |
| Total rows and rows with a JSON value | 3 and 2 |

SQL NULL and the JSON value null are different. COUNT(j) excludes only the one SQL NULL. If you restored a separate January-only backup, sensor_tag has two rows totaling 21. That image may predate ZZ_J.

## Apply this to your data {#apply-this-to-your-data}

If the restore fails or you are unsure of the target DB or path, stop before starting the instance and check the logs. A TAG time-range backup cannot be the parent of an incremental backup.

[Compare the source with both restores](/dbms/operations/admin/backup-restore-mount/#backup-practice)
