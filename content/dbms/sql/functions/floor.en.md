---
type: dbms
title: FLOOR
weight: 243
toc: true
hiddenNav: true
funcgroup: Math
description: Find the greatest integer less than or equal to the input. Check how negative numbers round down.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT FLOOR(-1.2);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `-2`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Rounds down toward negative infinity.

```sql
SELECT FLOOR(-1.2), FLOOR(3.9), FLOOR(-3.0);
```

```sql
Mach> SELECT FLOOR(-1.2), FLOOR(3.9), FLOOR(-3.0);
FLOOR(-1.2)  FLOOR(3.9)  FLOOR(-3.0)
-----------------------------------------
-2            3           -3
[1] row(s) selected.
```
