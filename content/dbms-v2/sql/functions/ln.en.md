---
type: dbms-v2
title: LN
weight: 262
toc: true
hiddenNav: true
funcgroup: Math
description: Calculate the natural logarithm of a positive number.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT LN(1);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `0`

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns the natural logarithm `ln(n)`.

```sql
SELECT LN(1), LN(10), LN(1000);
```

```sql
Mach> SELECT LN(1), LN(10), LN(1000);
LN(1)      LN(10)         LN(1000)
-----------------------------------
0          2.302585092994046 6.907755278982137
[1] row(s) selected.
```
