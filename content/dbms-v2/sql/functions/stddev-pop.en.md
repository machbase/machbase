---
type: dbms-v2
title: STDDEV_POP
weight: 306
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Compute the population standard deviation of a full set of measurements.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT STDDEV_POP(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `15`

See also · [STDDEV](/dbms-v2/sql/functions/stddev/)

## Arguments and restrictions {#arguments-and-restrictions}

See [STDDEV](/dbms-v2/sql/functions/stddev/) for argument ranges, return values, and examples of related functions.
