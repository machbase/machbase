---
type: dbms-v2
title: APPROX_MEDIAN
weight: 202
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Decide whether a median estimate is accurate enough for your data or you need the exact median of the sorted values.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT APPROX_MEDIAN(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `20`

See also · [APPROX_PERCENTILE](/dbms-v2/sql/functions/approx-percentile/) · [APPROX_P05](/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/dbms-v2/sql/functions/approx-p90/) · [APPROX_P95](/dbms-v2/sql/functions/approx-p95/)

## Arguments and restrictions {#arguments-and-restrictions}

See [APPROX_PERCENTILE](/dbms-v2/sql/functions/approx-percentile/) for argument ranges, return values, and examples of related functions.
