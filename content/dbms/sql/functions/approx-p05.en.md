---
type: dbms
title: APPROX_P05
weight: 203
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Estimate the 5th percentile near the lower end of a distribution.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT APPROX_P05(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `11.5`

See also · [APPROX_PERCENTILE](/dbms/sql/functions/approx-percentile/) · [APPROX_MEDIAN](/dbms/sql/functions/approx-median/) · [APPROX_P10](/dbms/sql/functions/approx-p10/) · [APPROX_P90](/dbms/sql/functions/approx-p90/) · [APPROX_P95](/dbms/sql/functions/approx-p95/)

## Arguments and restrictions {#arguments-and-restrictions}

See [APPROX_PERCENTILE](/dbms/sql/functions/approx-percentile/) for argument ranges, return values, and examples of related functions.
