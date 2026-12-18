---
type: dbms-v2
title: TO_IPV6_SAFE
weight: 323
toc: true
hiddenNav: true
funcgroup: Conversion
description: Handle invalid IPv6 addresses.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_IPV6_SAFE('invalid') IS NULL;
```

**Result type for this input**  `BOOLEAN`

**Expected result**  `TRUE`

See also · [TO_IPV6](/dbms-v2/sql/functions/to-ipv6/)

## Arguments and restrictions {#arguments-and-restrictions}

See [TO_IPV6](/dbms-v2/sql/functions/to-ipv6/) for argument ranges, return values, and examples of related functions.
