---
type: dbms-v2
toc: true
title: Store selected rows with INSERT SELECT
weight: 40
description: When source and target columns differ in name, or when you only need certain rows, check the SELECT result before writing.
---

{{< dbms_since "v9.0.0" >}} Standard

## Map a source column to a different name {#map-a-source-column-to-a-different-name}

Read only the ID and value `v` from [the first CSV](/dbms-v2/getting-started/first-file/) and insert rows with values of 30 or higher into `V2_ALERT`. Alias the source column `v` as `reading` in SELECT to match the target.

```sql
CREATE TRANSACTION TABLE V2_ALERT (
    id LONG PRIMARY KEY, reading LONG
);

VALIDATE INSERT INTO V2_ALERT BY NAME
SELECT v AS reading, id
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30;
```

Three rows reach the target checks. The two filtered out are not target errors. Check `TARGET_REJECTED` and `READ_REJECTED` before loading.

```sql
INSERT INTO V2_ALERT BY NAME
SELECT v AS reading, id
FROM READ('/srv/dfq/sensor.csv',
          'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG')
WHERE v >= 30;

SELECT COUNT(*), SUM(reading) FROM V2_ALERT;
```

The result is **3 rows with a sum of 120**. The input order is reading, id. Matching by name puts the values into the correct id and reading columns. Loading the same file again conflicts with the existing primary keys.

## Clean Up {#clean-up}

```sql
DROP TABLE V2_ALERT;
```

[BY NAME example](/dbms-v2/sql/syntax/validate/#mapping) · [Primary key conflicts](/dbms-v2/ingestion/retry/)
