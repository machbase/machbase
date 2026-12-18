---
type: dbms-v2
title: ROUND
weight: 294
toc: true
hiddenNav: true
funcgroup: Math
description: Round a number to the desired number of decimal places.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT ROUND(12.346,2);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `12.35`

## Syntax and usage {#reference}

{{< v2-cut >}}

Round to the specified number of places using the next digit (places + 1). Omitting the precision rounds to zero decimal places. A negative precision rounds to a position in the integer part.

In Machbase 9.0 Standard Edition, a SELECT expression can use a window result directly. Check the rounding precision and decide how to handle a previous value of zero. `ROUND(LAG(value, 1) OVER (ORDER BY time), 2)` [Use window functions in SELECT expressions](/dbms-v2/sql/syntax/window-function-over-syntax/#window-ratio)

```sql
ROUND(column_name, [decimals])
```

```sql
Mach> CREATE LOG TABLE round_table (c1 DOUBLE);
Created successfully.

Mach> INSERT INTO round_table VALUES (1.994);
1 row(s) inserted.

Mach> INSERT INTO round_table VALUES (1.995);
1 row(s) inserted.

Mach> SELECT c1, ROUND(c1, 2) FROM round_table;
c1                          ROUND(c1, 2)
-----------------------------------------------------------
1.995                       2
1.994                       1.99
```
