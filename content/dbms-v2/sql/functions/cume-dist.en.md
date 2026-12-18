---
type: dbms-v2
title: CUME_DIST
weight: 224
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find the fraction of values at or below a threshold.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT CUME_DIST(v, 20)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `0.75`

## Syntax and usage {#reference}

{{< v2-cut >}}

`CUME_DIST(value, threshold)` returns the cumulative fraction of rows whose `value` is at most `threshold`.

```sql
CUME_DIST(value, threshold)
```

- This is an aggregate function, not a window function.
- Both arguments must be numeric.
- `threshold` must be constant.
- The result is `DOUBLE` from `0.0` through `1.0`.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT CUME_DIST(latency_ms, 100)
FROM V2F_API_LOG;
```
