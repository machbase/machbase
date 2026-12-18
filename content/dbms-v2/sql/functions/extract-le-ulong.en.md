---
type: dbms-v2
title: EXTRACT_LE_ULONG
weight: 237
toc: true
hiddenNav: true
funcgroup: Conversion
description: Read an unsigned integer from a little-endian device frame.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT EXTRACT_LE_ULONG(X'FE',0,8);
```

**Result type for this input**  `ULONG`

**Expected result**  `254`

See also · [EXTRACT_BIT](/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/dbms-v2/sql/functions/extract-le-long/)

## Arguments and restrictions {#arguments-and-restrictions}

See [EXTRACT_BIT](/dbms-v2/sql/functions/extract-bit/) for argument ranges, return values, and examples of related functions.
