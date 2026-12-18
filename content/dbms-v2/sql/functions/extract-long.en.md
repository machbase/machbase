---
type: dbms-v2
title: EXTRACT_LONG
weight: 238
toc: true
hiddenNav: true
funcgroup: Conversion
description: Read part of a binary frame as a signed integer.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT EXTRACT_LONG(X'FF',0,8);
```

**Result type for this input**  `LONG`

**Expected result**  `-1`

See also · [EXTRACT_BIT](/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_ULONG](/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/dbms-v2/sql/functions/extract-le-ulong/)

## Arguments and restrictions {#arguments-and-restrictions}

See [EXTRACT_BIT](/dbms-v2/sql/functions/extract-bit/) for argument ranges, return values, and examples of related functions.
