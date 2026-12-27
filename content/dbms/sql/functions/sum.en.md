---
type: dbms
title: SUM
weight: 309
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Add readings that represent separate quantities. For a cumulative meter, calculate interval differences first.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT SUM(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `100`

## Syntax and usage {#reference}

{{< dbms-cut >}}

For LONG and ULONG, `SUM`, `SUMSQ` and multiplication fail when an intermediate result leaves the [valid range](/dbms/sql/types/#integer-storage) or hits a NULL sentinel.
Aggregates skip NULLs. Widen **before** arithmetic with `SUM(CAST(V AS DECIMAL(38,0)))`. For a sum of squares use `SUM(CAST(V AS DECIMAL(38,0)) * CAST(V AS DECIMAL(38,0)))`.

Aggregate function returning the sum of a numeric column.

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Use a window sum
directly in expressions. To aggregate window results with an ordinary SUM, use an outer SELECT.
[Use window functions in SELECT expressions](/dbms/sql/syntax/window-function-over-syntax/#window-combine)

```sql
SUM(column_name)
```

```sql
Mach> CREATE LOG TABLE sum_table (c1 INTEGER, c2 INTEGER);
Created successfully.

Mach> INSERT INTO sum_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(3, 4);
1 row(s) inserted.

Mach> SELECT c1, SUM(c1) from sum_table group by c1;
c1          SUM(c1)
------------------------------------
2           6
3           3
1           3
[3] row(s) selected.

Mach> SELECT c1, SUM(c2) from sum_table group by c1;
c1          SUM(c2)
------------------------------------
2           6
3           4
1           6
[3] row(s) selected.
```

Use `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` for a running sum that keeps each reading.
Specify a `ROWS` frame to sum only recent rows.
[Total counts and running sums](/dbms/sql/syntax/window-function-over-syntax/#window-aggregate)
