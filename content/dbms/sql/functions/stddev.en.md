---
type: dbms
title: STDDEV
weight: 305
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Compute the sample standard deviation to measure dispersion.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT STDDEV(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `17.32050808`

See also · [STDDEV_POP](/dbms/sql/functions/stddev-pop/)

## Syntax and usage {#reference}

{{< dbms-cut >}}

When a counter increases by one from `9007199254740992`, adjacent readings can map to the same DOUBLE.
Pass the original LONG or ULONG readings to measure small changes. Casting first to DOUBLE can distort the spread or slope.

Aggregate functions returning sample standard deviation (STDDEV) and population standard deviation
(STDDEV_POP), respectively the square roots of VARIANCE and VAR_POP.

```sql
STDDEV(column)
STDDEV_POP(column)
```

```sql
Mach> CREATE LOG TABLE stddev_table(c1 INTEGER, C2 DOUBLE);

Mach> INSERT INTO stddev_table VALUES (1, 1);
1 row(s) inserted.

Mach> INSERT INTO stddev_table VALUES (2, 1);
1 row(s) inserted.

Mach> INSERT INTO stddev_table VALUES (3, 2);
1 row(s) inserted.

Mach> INSERT INTO stddev_table VALUES (4, 2);
1 row(s) inserted.

Mach> SELECT c2, STDDEV(c1) FROM stddev_table GROUP BY c2;
c2                          STDDEV(c1)
-----------------------------------------------------------
1                           0.707107
2                           0.707107
[2] row(s) selected.

Mach> SELECT c2, STDDEV_POP(c1) FROM stddev_table GROUP BY c2;
c2                          STDDEV_POP(c1)
-----------------------------------------------------------
1                           0.5
2                           0.5
[2] row(s) selected.
```
