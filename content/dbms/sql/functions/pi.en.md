---
type: dbms
title: PI
weight: 284
toc: true
hiddenNav: true
funcgroup: Math
description: Return the value of pi for converting between degrees and radians.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT PI();
```

**Result type for this input**  `DOUBLE`

**Expected result**  `3.141592654`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Returns π as `DOUBLE`.

```sql
SELECT PI();
```

```sql
Mach> SELECT PI();
PI()
------------------------------
3.141592653589793
[1] row(s) selected.
```
