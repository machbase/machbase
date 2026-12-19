---
type: dbms
title: TAN
weight: 312
toc: true
hiddenNav: true
funcgroup: Math
description: Compute the tangent of an angle in radians.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TAN(0);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `0`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Returns tangent for an input in radians.

```sql
SELECT TAN(0), TAN(PI()/4), TAN(PI());
```

```sql
Mach> SELECT TAN(0), TAN(PI()/4), TAN(PI());
TAN(0)      TAN(PI()/4)  TAN(PI())
-----------------------------------
0           1            0
[1] row(s) selected.
```
