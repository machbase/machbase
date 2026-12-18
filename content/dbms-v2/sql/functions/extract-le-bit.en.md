---
type: dbms-v2
title: EXTRACT_LE_BIT
weight: 235
toc: true
hiddenNav: true
funcgroup: Conversion
description: Count bit positions from the least significant bit of the first byte in a frame.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT EXTRACT_LE_BIT(X'80',0);
```

**Result type for this input**  `SHORT`

**Expected result**  `0`

See also · [EXTRACT_BIT](/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LONG](/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/dbms-v2/sql/functions/extract-le-ulong/)

## Arguments and restrictions {#arguments-and-restrictions}

See [EXTRACT_BIT](/dbms-v2/sql/functions/extract-bit/) for argument ranges, return values, and examples of related functions.
