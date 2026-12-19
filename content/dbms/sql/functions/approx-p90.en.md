---
type: dbms
title: APPROX_P90
weight: 205
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find an approximate value for the 90th percentile.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT APPROX_P90(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `41`

See also · [APPROX_PERCENTILE](/dbms/sql/functions/approx-percentile/) · [APPROX_MEDIAN](/dbms/sql/functions/approx-median/) · [APPROX_P05](/dbms/sql/functions/approx-p05/) · [APPROX_P10](/dbms/sql/functions/approx-p10/) · [APPROX_P95](/dbms/sql/functions/approx-p95/)

## Arguments and restrictions {#arguments-and-restrictions}

See [APPROX_PERCENTILE](/dbms/sql/functions/approx-percentile/) for argument ranges, return values, and examples of related functions.
