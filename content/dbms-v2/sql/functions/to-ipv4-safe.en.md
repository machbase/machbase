---
type: dbms-v2
title: TO_IPV4_SAFE
weight: 321
toc: true
hiddenNav: true
funcgroup: Conversion
description: Detect malformed IPv4 addresses in the input.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_IPV4_SAFE('invalid') IS NULL;
```

**Result type for this input**  `BOOLEAN`

**Expected result**  `TRUE`

See also · [TO_IPV4](/dbms-v2/sql/functions/to-ipv4/)

## Arguments and restrictions {#arguments-and-restrictions}

See [TO_IPV4](/dbms-v2/sql/functions/to-ipv4/) for argument ranges, return values, and examples of related functions.
