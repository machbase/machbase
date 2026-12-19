---
type: dbms
title: SIN
weight: 302
toc: true
hiddenNav: true
funcgroup: Math
description: Compute the sine of an angle in radians.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT SIN(PI()/2);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `1`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Returns sine for an input in radians.

```sql
SELECT SIN(0), SIN(PI()/2), SIN(PI());
```

```sql
Mach> SELECT SIN(0), SIN(PI()/2), SIN(PI());
SIN(0)      SIN(PI()/2)   SIN(PI())
------------------------------------
0           1             0
[1] row(s) selected.
```
