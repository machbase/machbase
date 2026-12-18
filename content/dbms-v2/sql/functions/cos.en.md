---
type: dbms-v2
title: COS
weight: 222
toc: true
hiddenNav: true
funcgroup: Math
description: Compute the cosine of an angle in radians.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT COS(0);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `1`

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns cosine for an input in radians.

```sql
SELECT COS(0), COS(PI()), COS(PI()/2);
```

```sql
Mach> SELECT COS(0), COS(PI()), COS(PI()/2);
COS(0)      COS(PI())   COS(PI()/2)
-------------------------------------
1           -1          0
[1] row(s) selected.
```
