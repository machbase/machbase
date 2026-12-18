---
type: dbms-v2
title: CEIL
weight: 221
toc: true
hiddenNav: true
funcgroup: Math
description: Find the smallest integer greater than or equal to the input.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT CEIL(-1.2);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `-1`

## Syntax and usage {#reference}

{{< v2-cut >}}

Rounds up toward positive infinity.

```sql
SELECT CEIL(-1.2), CEIL(3.2), CEIL(-3.0);
```

```sql
Mach> SELECT CEIL(-1.2), CEIL(3.2), CEIL(-3.0);
CEIL(-1.2)  CEIL(3.2)  CEIL(-3.0)
-------------------------------------
-1           4          -3
[1] row(s) selected.
```
