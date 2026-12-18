---
type: dbms-v2
title: EXP
weight: 233
toc: true
hiddenNav: true
funcgroup: Math
description: Raise Euler's number e to a power.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT EXP(0);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `1`

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns `e^n`.

```sql
SELECT EXP(0), EXP(1), EXP(-1);
```

```sql
Mach> SELECT EXP(0), EXP(1), EXP(-1);
EXP(0)      EXP(1)         EXP(-1)
-----------------------------------
1           2.718281828459045 0.36787944117144233
[1] row(s) selected.
```
