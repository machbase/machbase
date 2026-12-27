---
type: dbms
title: TRUNC
weight: 327
toc: true
hiddenNav: true
funcgroup: Math
description: Truncate a number at the specified decimal place.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TRUNC(12.349, 2);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `12.34`

## Syntax and usage {#reference}

{{< dbms-cut >}}

DOUBLE uses the stored binary value. `1.4999999999999994` falls below the midpoint and rounds to 1. The results are `1`, `-2` and `-1`. Use DECIMAL for amounts with fixed decimal places.

```sql
SELECT ROUND(CAST('1.4999999999999994' AS DOUBLE), 0),
       ROUND(CAST('-1.5' AS DOUBLE), 0),
       TRUNC(CAST('-1.5' AS DOUBLE), 0);
```

TRUNC truncates a value to n decimal places.

If n is omitted, it defaults to 0 and removes all decimal places. Negative n truncates at the
corresponding position before the decimal point.

```sql
TRUNC(number [, n])
```

```sql
Mach> CREATE LOG TABLE num_trunc_table (i1 DOUBLE);
Created successfully.

Mach> INSERT INTO num_trunc_table VALUES (158.799);
1 row(s) inserted.

Mach> SELECT TRUNC(i1, 1), TRUNC(i1, -1) FROM num_trunc_table;
TRUNC(i1, 1)                TRUNC(i1, -1)
-----------------------------------------------------------
158.7                       150
[1] row(s) selected.

Mach> SELECT TRUNC(i1, 2), TRUNC(i1, -2) FROM num_trunc_table;
TRUNC(i1, 2)                TRUNC(i1, -2)
-----------------------------------------------------------
158.79                      100
[1] row(s) selected.
```
