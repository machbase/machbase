---
type: dbms
title: PERCENTILE_DISC
weight: 283
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Choose the observed value at the requested percentile from the sorted input.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT PERCENTILE_DISC(v, 0.75)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `20`

See also · [PERCENTILE_CONT](/dbms/sql/functions/percentile-cont/)

## Arguments and restrictions {#arguments-and-restrictions}

See [PERCENTILE_CONT](/dbms/sql/functions/percentile-cont/) for argument ranges, return values, and examples of related functions.
