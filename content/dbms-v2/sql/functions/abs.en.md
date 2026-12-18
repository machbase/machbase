---
type: dbms-v2
title: ABS
weight: 200
toc: true
hiddenNav: true
funcgroup: Math
description: Take the absolute difference between the setpoint and measured temperature to compare the size of rises and falls.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT ABS(21.5 - 23.0);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `1.5`

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns the absolute value of a numeric column as a floating-point number.

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Use ABS for the
magnitude of a change. `ABS(value - LAG(value, 1) OVER (ORDER BY time))`
[Use window functions in SELECT expressions](/dbms-v2/sql/syntax/window-function-over-syntax/#window-scalar)

```sql
ABS(column_expr)
```

```sql
Mach> CREATE LOG TABLE abs_table (c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
Created successfully.

Mach> INSERT INTO abs_table VALUES(1, 1.0, '');
1 row(s) inserted.

Mach> INSERT INTO abs_table VALUES(2, 2.0, 'sqltest');
1 row(s) inserted.

Mach> INSERT INTO abs_table VALUES(3, 3.0, 'sqltest');
1 row(s) inserted.

Mach> SELECT ABS(c1), ABS(c2) FROM abs_table;
SELECT ABS(c1), ABS(c2) from abs_table;
ABS(c1)                     ABS(c2)
-----------------------------------------------------------
3                           3
2                           2
1                           1
[3] row(s) selected.
```
