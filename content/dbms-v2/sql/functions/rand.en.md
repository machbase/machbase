---
type: dbms-v2
title: RAND
weight: 288
toc: true
hiddenNav: true
funcgroup: Math
description: Check whether the same seed produces reproducible random numbers.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT RAND(5) = RAND(5);
```

**Result type for this input**  `BOOLEAN`

**Expected result**  `TRUE`

## Syntax and usage {#reference}

{{< v2-cut >}}

Generates a random value.

```sql
SELECT RAND(5) = RAND(5) AS same_seed, RAND(7) = RAND(8) AS diff_seed, RAND() = RAND() AS diff_default;
```

```sql
Mach> SELECT RAND(5) = RAND(5) AS same_seed, RAND(7) = RAND(8) AS diff_seed, RAND() = RAND() AS diff_default FROM m$sys_users WHERE name = 'SYS';
same_seed   diff_seed   diff_default
------------------------------------
1           0           0
[1] row(s) selected.
```

`RAND(seed)` returns the same value for the same seed. `RAND()` generates a value in
`[0,1)` from internal session state.
