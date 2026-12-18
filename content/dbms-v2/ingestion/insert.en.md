---
type: dbms-v2
toc: true
title: Check one row at a time with INSERT
weight: 10
description: Name the target columns explicitly so values retain their meaning even if the column order changes.
---

{{< dbms_since >}}

## First insert {#first-insert}

Add a row to `V2_TEMPS` from the [first sensor exercise](/dbms-v2/getting-started/first-sensor/). Its timestamp does not overlap the three existing readings. Execute this statement once.

```sql
INSERT INTO V2_TEMPS (name, time, value)
VALUES ('motor-A', TO_DATE('2026-01-01 10:00:30'), 36);
```

## Check the insert and the query separately {#check-the-insert-and-the-query-separately}

If INSERT reports one row, do not repeat it. An immediate query with the narrow time filter below may temporarily return no rows while TAG data becomes visible. Repeat only the SELECT, keeping the same WHERE condition.

In this exercise, flush the buffer with the command below before checking the value. Production ingestion does not require this after every write.

```sql
EXEC TABLE_FLUSH(V2_TEMPS);
```

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:30')
  AND time <  TO_DATE('2026-01-01 10:00:31');
```

Once the row is visible, you should see a single reading of 36 at 10:00:30. If it is still missing, check the database, tag name, and session time zone. See [Read paths and visibility](/dbms-v2/architecture/visibility/). If you ran the insert more than once, check [duplicate handling](/dbms-v2/ingestion/quality/) first.

## Which columns should I supply? {#which-columns-should-i-supply}

- A tag name may be unique only within a machine. Include the plant ID in your naming scheme if other plants use the same equipment IDs.
- Track the time zone the ingestion program uses for device timestamps.
- Omitting a column that has a DEFAULT and explicitly supplying SQL NULL have different effects.
- For repeated executions, bind parameters instead of building SQL from strings.

[Full INSERT syntax](/dbms-v2/sql/syntax/dml-syntax/#insert-into) · [Named parameters](/dbms-v2/sql/syntax/named-bind-parameter-syntax/) · [Clean up](/assets/dbms-v2/start/finish-sensor.sql)
