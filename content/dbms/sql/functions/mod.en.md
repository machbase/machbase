---
type: dbms
title: MOD
weight: 270
toc: true
hiddenNav: true
funcgroup: Math
description: Use the remainder after division to assign device IDs to groups in rotation.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT MOD(10,3);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `1`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Integer inputs produce an exact remainder before conversion to DOUBLE. A zero divisor raises an error. The results are `1`, `2.5` and `-2.5`.

```sql
SELECT MOD(CAST(9007199254740993 AS LONG), 2),
       CAST(5 AS ULONG) / CAST(2 AS ULONG),
       CAST(-5 AS LONG) / CAST(2 AS ULONG);
```

Division by `/` preserves fractions and signs even with ULONG. Conversion to DOUBLE can round the low digits of large integers.

Calculate the remainder after truncating the quotient toward zero.

```sql
SELECT MOD(10, 3), MOD(11, 4), MOD(-10, 3), MOD(3.5, 0.5);
```

```sql
Mach> SELECT MOD(10, 3), MOD(11, 4), MOD(-10, 3), MOD(3.5, 0.5);
MOD(10, 3)  MOD(11, 4)  MOD(-10, 3)  MOD(3.5, 0.5)
-------------------------------------------------------
1           3           -1           0
[1] row(s) selected.
```
