---
type: dbms
title: VARIANCE
weight: 331
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Calculate sample variance. Use VAR_POP for the variance of the entire population.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT VARIANCE(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `300`

See also · [VAR_POP](/dbms/sql/functions/var-pop/)

## Syntax and usage {#reference}

{{< dbms-cut >}}

When a counter increases by one from `9007199254740992`, adjacent readings can map to the same DOUBLE.
Pass the original LONG or ULONG readings to measure small changes. Casting first to DOUBLE can distort the spread or slope.

Aggregate functions returning variance of a numeric column. VARIANCE returns sample variance. VAR_POP returns population variance.

```sql
VARIANCE(column_name)
VAR_POP(column_name)
```

```sql
Mach> CREATE LOG TABLE var_table(c1 INTEGER, c2 DOUBLE);
Created successfully.

Mach> INSERT INTO var_table VALUES (1, 1);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (2, 1);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (2, 2);
1 row(s) inserted.

Mach> SELECT VARIANCE(c1) FROM var_table;
VARIANCE(c1)
------------------------------
0.333333
[1] row(s) selected.

Mach> SELECT VAR_POP(c1) FROM var_table;
VAR_POP(c1)
------------------------------
0.25
[1] row(s) selected.
```
