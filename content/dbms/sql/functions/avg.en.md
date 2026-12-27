---
type: dbms
title: AVG
weight: 216
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Compute the arithmetic mean of temperature readings. The denominator is the number of non-NULL readings.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT AVG(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `25`

## Syntax and usage {#reference}

{{< dbms-cut >}}

For LONG and ULONG, the server divides the integer sum by the non-NULL count and rounds the mean to DOUBLE. No valid input yields NULL.
To retain the fraction in the mean of `9007199254740992` and `9007199254740993`, use `AVG(CAST(N AS DECIMAL(38,0)))`. Casting the result cannot restore lost digits.

Aggregate function returning the average of a numeric column.

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Subtract a moving
average directly from a reading.
[Moving average deviation](/dbms/query/rows/#window-deviation)

```sql
AVG(column_name)
```

```sql
Mach> CREATE LOG TABLE avg_table (id1 INTEGER, id2 INTEGER);
Created successfully.

Mach> INSERT INTO avg_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(null, 4);
1 row(s) inserted.

Mach> SELECT id1, AVG(id2) FROM avg_table GROUP BY id1;
id1         AVG(id2)
-------------------------------------------
2                2
NULL             4
1                2
```
