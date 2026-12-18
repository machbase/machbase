---
type: dbms-v2
title: POWER
weight: 286
toc: true
hiddenNav: true
funcgroup: Math
description: Raise a base to a specified exponent.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT POWER(2, 3);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `8`

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns `base` raised to `exponent`.

```sql
SELECT POWER(2, 3), POWER(9, 0.5), POWER(4, -1);
```

```sql
Mach> SELECT POWER(2, 3), POWER(9, 0.5), POWER(4, -1);
POWER(2, 3)   POWER(9, 0.5)   POWER(4, -1)
------------------------------------------------
8             3.0000000000000000 0.2500000000000000
[1] row(s) selected.
```
