---
type: dbms-v2
toc: true
title: Compare the latest temperatures and changes for two motors
weight: 32
description: Is the hotter motor also the one with the larger temperature increase?
nextstep: getting-started/first-python
---

{{< dbms_since "v9.0.0" >}}

Continue from [your first sensor readings](/dbms-v2/getting-started/first-sensor/) on **9.0 Standard**. `V2_TEMPS` should contain three readings for motor-A. Either run the [SQL file that adds motor B and queries both motors](/assets/dbms-v2/start/first-query.sql) or follow the steps below. They contain the same statements.

If you are unsure whether you ran the inserts, first count the readings for each motor.

```sql
SELECT name, COUNT(*) AS n FROM V2_TEMPS GROUP BY name ORDER BY name;
```

- If only A has readings and there are three, start at step 1.
- If A has three readings and B has two, skip the inserts and [query from step 2](#latest).
- Otherwise, pause before inserting anything. Check the database, table name, and timestamps already stored.

## 1. Add motor B with a different sampling interval {#1-add-motor-b-with-a-different-sampling-interval}

```sql
INSERT INTO V2_TEMPS VALUES ('motor-B', TO_DATE('2026-01-01 10:00:00'), 22);
INSERT INTO V2_TEMPS VALUES ('motor-B', TO_DATE('2026-01-01 10:00:15'), 28);
EXEC TABLE_FLUSH(V2_TEMPS);
```

## 2. Select the last reading for each name {#latest}

```sql
SELECT name, time, value
FROM V2_TEMPS
LATEST ON time PARTITION BY name
ORDER BY name;
```

| Name | Last measurement | Temperature |
|---|---|---:|
| motor-A | 10:00:20 | 34 |
| motor-B | 10:00:15 | 28 |

The two timestamps differ. Filtering for the single latest timestamp across the whole table would miss motor-B.

## 3. Compare each reading with the previous one for the same motor {#3-compare-each-reading-with-the-previous-one-for-the-same-motor}

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (
           PARTITION BY name ORDER BY time
       ) AS delta
FROM V2_TEMPS
ORDER BY name, time;
```

| Name | Timestamps | Temperature | Change from previous |
|---|---|---:|---:|
| motor-A | 10:00:00 | 31 | NULL |
| motor-A | 10:00:10 | 35 | +4 |
| motor-A | 10:00:20 | 34 | −1 |
| motor-B | 10:00:00 | 22 | NULL |
| motor-B | 10:00:15 | 28 | +6 |

**A has the higher final temperature, but B has the larger increase between its last two readings.** The sampling intervals differ, so divide each change by the corresponding time difference to calculate a rate. NULL on the first row means there is no previous reading. Replacing it with zero would make it indistinguishable from no change.

- Keep the table if you are continuing to [aggregate the readings in Python](/dbms-v2/getting-started/first-python/).
- If you stop here, use the [cleanup script](/assets/dbms-v2/start/finish-sensor.sql) to remove only the table you created.
- If several readings share a timestamp, see [Handling ties](/dbms-v2/troubleshooting/tie-conflict/).
