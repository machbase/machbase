---
type: dbms-v2
title: LOG
weight: 263
toc: true
hiddenNav: true
funcgroup: Math
description: Calculate the logarithm of a signal value in a specified base.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT LOG(2, 8);
```

**Result type for this input**  `DOUBLE`

**Expected result**  `3`

## Syntax and usage {#reference}

{{< v2-cut >}}

`LOG(n)` calculates the natural logarithm. `LOG(base, n)` calculates the logarithm to the specified base.

```sql
SELECT LOG(2, 8), LOG(100), LOG(10, 1000);
```

```sql
Mach> SELECT LOG(2, 8), LOG(100), LOG(10, 1000);
LOG(2, 8)   LOG(100)             LOG(10, 1000)
------------------------------------------------
3           4.605170185988092     3
[1] row(s) selected.
```
