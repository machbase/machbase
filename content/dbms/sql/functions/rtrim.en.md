---
type: dbms
title: RTRIM
weight: 298
toc: true
hiddenNav: true
funcgroup: Strings
description: Remove trailing separators from a code.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT RTRIM('M7--','-');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `M7`

See also · [LTRIM](/dbms/sql/functions/ltrim/)

## Arguments and restrictions {#arguments-and-restrictions}

See [LTRIM](/dbms/sql/functions/ltrim/) for argument ranges, return values, and examples of related functions.

For valid UTF-8 the pattern is a set of characters. Both `LTRIM('ABBA7','BA')` and `RTRIM('7ABBA','BA')` return `7`. Each consecutive A or B is removed regardless of order.
