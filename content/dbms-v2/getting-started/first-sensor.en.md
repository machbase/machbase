---
type: dbms-v2
toc: true
title: Store your first sensor readings
weight: 31
description: Store three temperature readings taken ten seconds apart on one motor. You will add a second motor in the next exercise.
nextstep: getting-started/first-query
---

{{< dbms_since >}}

Use the tag name to identify the equipment and the time field for **when the device took the reading**. If several motors report temperature in the same format, use their names to distinguish them in one TAG table.

{{< v2-path "Steps" "Motor A" "3 readings, 10s apart" "V2_TEMPS" "Read in time order" >}}

## 1. Create a table in an empty practice database {#1-create-a-table-in-an-empty-practice-database}

Connect as in the [10-minute quick start](/dbms-v2/getting-started/quick-start/). If `V2_TEMPS` exists, choose a different practice database or an unused table name. Replace `V2_TEMPS` everywhere in **the first sensor script, the motor B inserts, the Python program, and the cleanup script**. Use the same server, database, and account in all three exercises. Each client needs its own connection settings.

Run the [first sensor SQL file](/assets/dbms-v2/start/first-sensor.sql) once or execute the following statements in order.

```sql
CREATE TAG TABLE V2_TEMPS (
    name VARCHAR(40) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
```

| Column | Sample input | Reason |
|---|---|---|
| name | motor-A | Use the same tag name for every reading from this motor. |
| time | 2026-01-01 10:00:00 | Time of measurement in the `BASETIME` column. |
| value | 31 | Use the same unit (°C) for all readings. |

## 2. Insert three temperatures {#2-insert-three-temperatures}

```sql
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:00'), 31);
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:10'), 35);
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:20'), 34);
EXEC TABLE_FLUSH(V2_TEMPS);
```

This exercise calls `TABLE_FLUSH` to flush buffered data. You do not need to call it after each insert. For continuous ingestion, see [When data becomes visible](/dbms-v2/architecture/visibility/).

## 3. Check the results by tag name {#3-check-the-results-by-tag-name}

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
ORDER BY time;
```

| Name | Timestamps | Temperature (°C) |
|---|---|---:|
| motor-A | 10:00:00 | 31 |
| motor-A | 10:00:10 | 35 |
| motor-A | 10:00:20 | 34 |

The same name appears three times because each row represents a different measurement time. Keep the table for [Compare two motors](/dbms-v2/getting-started/first-query/).

## Clean up only if you stop here {#clean-up-only-if-you-stop-here}

The following command deletes the table and its data. Verify that you created it for this exercise.

```sql
DROP TABLE V2_TEMPS;
```
