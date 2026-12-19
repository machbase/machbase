---
type: dbms
title: EXTRACT_LE_LONG
weight: 236
toc: true
hiddenNav: true
funcgroup: Conversion
description: Read a signed integer from a little-endian device frame.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT EXTRACT_LE_LONG(X'FE',0,8);
```

**Result type for this input**  `LONG`

**Expected result**  `-2`

See also · [EXTRACT_BIT](/dbms/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/dbms/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/dbms/sql/functions/extract-long/) · [EXTRACT_ULONG](/dbms/sql/functions/extract-ulong/) · [EXTRACT_LE_ULONG](/dbms/sql/functions/extract-le-ulong/)

## Arguments and restrictions {#arguments-and-restrictions}

See [EXTRACT_BIT](/dbms/sql/functions/extract-bit/) for argument ranges, return values, and examples of related functions.
