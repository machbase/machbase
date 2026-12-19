---
type: dbms
title: VAR_POP
weight: 332
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Calculate the variance of the entire population.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT VAR_POP(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `225`

See also · [VARIANCE](/dbms/sql/functions/variance/)

## Arguments and restrictions {#arguments-and-restrictions}

See [VARIANCE](/dbms/sql/functions/variance/) for argument ranges, return values, and examples of related functions.
