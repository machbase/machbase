---
type: dbms-v2
title: MEDIAN
weight: 268
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find the middle value of the valid readings in sorted order.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT MEDIAN(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `20`

## Syntax and usage {#reference}

{{< v2-cut >}}

`MEDIAN(value)` returns the exact median of a numeric expression, using the same behavior as
`PERCENTILE_CONT(value, 0.5)`.

```sql
MEDIAN(value)
```

- `value` must be numeric.
- `NULL` values are ignored.
- The return type is `DOUBLE`.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT MEDIAN(temp_c)
FROM V2F_SENSOR_LOG;
```
