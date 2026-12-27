---
type: dbms
title: SUMSQ
weight: 310
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Square each valid reading and add the results.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT SUMSQ(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `3400`

## Syntax and usage {#reference}

{{< dbms-cut >}}

For LONG and ULONG, `SUM`, `SUMSQ` and multiplication fail when an intermediate result leaves the [valid range](/dbms/sql/types/#integer-storage) or hits a NULL sentinel.
Aggregates skip NULLs. Widen **before** arithmetic with `SUM(CAST(V AS DECIMAL(38,0)))`. For a sum of squares use `SUM(CAST(V AS DECIMAL(38,0)) * CAST(V AS DECIMAL(38,0)))`.

SUMSQ returns the sum of squared numeric values.

```sql
SUMSQ(value)
```

```sql
Mach> CREATE LOG TABLE sumsq_table (c1 INTEGER, c2 INTEGER);
Created successfully.

Mach> INSERT INTO sumsq_table VALUES (1, 1);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (1, 3);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (2, 4);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (2, 5);
1 row(s) inserted.

Mach> SELECT c1, SUMSQ(c2) FROM sumsq_table GROUP BY c1;
c1          SUMSQ(c2)
------------------------------------
2           41
1           14
[2] row(s) selected.
```
