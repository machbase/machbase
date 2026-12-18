---
type: dbms-v2
title: ARRAY_VALID_MASK
weight: 215
toc: true
hiddenNav: true
funcgroup: Arrays
description: Read a bit mask of non-NULL elements. The least significant bit represents the first element.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_HEX(ARRAY_VALID_MASK([10,NULL,30]));
```

**Result type for this input**  `VARCHAR`

**Expected result**  `05`

See also · [ARRAY_AT](/dbms-v2/sql/functions/array-at/) · [ARRAY_SLICE](/dbms-v2/sql/functions/array-slice/)

## Arguments and restrictions {#arguments-and-restrictions}

See [ARRAY_AT](/dbms-v2/sql/functions/array-at/) for argument ranges, return values, and examples of related functions.
