---
type: dbms-v2
title: POW
weight: 285
toc: true
hiddenNav: true
funcgroup: Math
description: Raise a number to a power using the same operation as POWER.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT POW(2, -1);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `0.5`

## Syntax and usage {#reference}

{{< v2-cut >}}

Alias for `POWER()`.

```sql
SELECT POW(2, 3), POW(2, -1), POW(10, 0);
```

```sql
Mach> SELECT POW(2, 3), POW(2, -1), POW(10, 0);
POW(2, 3)   POW(2, -1)   POW(10, 0)
-----------------------------------------
8           0.5           1
[1] row(s) selected.
```
