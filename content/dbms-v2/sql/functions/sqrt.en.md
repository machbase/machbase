---
type: dbms-v2
title: SQRT
weight: 304
toc: true
hiddenNav: true
funcgroup: Math
description: Take the square root of a nonnegative value, for example to derive the standard deviation from the variance.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT SQRT(9);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `3`

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns the square root.

```sql
SELECT SQRT(9), SQRT(2.25), SQRT(16.0);
```

```sql
Mach> SELECT SQRT(9), SQRT(2.25), SQRT(16.0);
SQRT(9)   SQRT(2.25)         SQRT(16.0)
-----------------------------------------------
3         1.5000000000000000  4
[1] row(s) selected.
```
