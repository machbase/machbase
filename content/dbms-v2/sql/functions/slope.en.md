---
type: dbms-v2
title: SLOPE
weight: 303
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find the slope of the line that describes how a reading changes with its sequence number.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT SLOPE(v, id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `12`

## Syntax and usage {#reference}

{{< v2-cut >}}

`SLOPE(y, x)` calculates the linear regression slope for numeric `(x, y)` points.

```sql
SLOPE(y, x)
```

- Both arguments must be numeric.
- `NULL` values are ignored.
- The result is `NULL` if there are too few valid points or the variance of `x` is zero.
- The return type is `DOUBLE`.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT SLOPE(temp_c, sample_sec)
FROM V2F_SENSOR_LOG;
```
