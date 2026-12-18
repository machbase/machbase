---
type: dbms-v2
title: COUNT
weight: 223
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Count all rows and non-NULL readings side by side. The difference is the number of NULLs.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT COUNT(*), COUNT(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `LONG`, `LONG`

**Expected result**  `5`, `4`

Of the five readings, only ID 5 is NULL. A zero reading would also count toward COUNT(v).

## Syntax and usage {#reference}

{{< v2-cut >}}

Aggregate function that counts records in a column.

```sql
COUNT(column_name)
```

```sql
Mach> CREATE LOG TABLE count_table (id1 INTEGER, id2 INTEGER);
Created successfully.

Mach> INSERT INTO count_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(null, 4);
1 row(s) inserted.

Mach> SELECT COUNT(*) FROM count_table;
COUNT(*)
-----------------------
7
[1] row(s) selected.

Mach> SELECT COUNT(id1) FROM count_table;
COUNT(id1)
-----------------------
6
[1] row(s) selected.
```

Use `COUNT(*) OVER ()` to show the total on every row. Use `COUNT(*) OVER (PARTITION BY sensor)` to
count rows per sensor and `COUNT(v) OVER (PARTITION BY sensor)` to count non-NULL readings.
[Total counts and running sums](/dbms-v2/sql/syntax/window-function-over-syntax/#sensor-counts)
