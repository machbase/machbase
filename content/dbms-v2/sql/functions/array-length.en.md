---
type: dbms-v2
title: ARRAY_LENGTH
weight: 212
toc: true
hiddenNav: true
funcgroup: Arrays
description: Distinguish an array's declared limit from its actual length. NULL elements count toward the length.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT ARRAY_LENGTH(ARRAY[10,NULL,30]);
```

**Result type for this input**  `LONG`

**Expected result**  `3`

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}}

`ARRAY_LENGTH(array_value)` returns the actual number of elements in a non-NULL ARRAY as LONG.

```sql
SELECT ARRAY_LENGTH(ARRAY[10, NULL, 30]);
-- 3
```

An empty ARRAY has length 0. An ARRAY containing only NULL elements still returns its actual length. A whole-array NULL returns NULL. `ARRAY_LENGTH(NULL)` without type information is an error. For ARRAY syntax and constraints,
see [Numeric ARRAY Types](/dbms-v2/sql/types/array/).
