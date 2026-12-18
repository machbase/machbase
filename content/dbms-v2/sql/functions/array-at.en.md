---
type: dbms-v2
title: ARRAY_AT
weight: 211
toc: true
hiddenNav: true
funcgroup: Arrays
description: Select one sensor reading from an array. Positions start at zero, so the second value is at position 1.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT ARRAY_AT([10,20,30], 1);
```

**Result type for this input**  `INTEGER`

**Expected result**  `20`

For an array column, you can also specify the index directly, as in `A[1]`.

See also · [ARRAY_SLICE](/dbms-v2/sql/functions/array-slice/) · [ARRAY_VALID_MASK](/dbms-v2/sql/functions/array-valid-mask/)

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

`ARRAY_AT(a,i)` returns the element at a 0-based position and returns an error out of range.
`ARRAY_SLICE(a,start,count[,stride])` keeps the same element type and selects the stated number of
elements.
`ARRAY_VALID_MASK(a)` returns a BINARY marking the valid elements as 1 from the low bit up.

See [the argument ranges and examples](/dbms-v2/sql/types/array/#array-functions).
