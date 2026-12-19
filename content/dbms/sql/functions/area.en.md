---
type: dbms
title: AREA
weight: 208
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Compute the area under a curve from readings and their positions on an axis. The units differ from those of SUM.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT AREA(v, id)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `70`

## Syntax and usage {#reference}

{{< dbms-cut >}}

`AREA(y, x)` is an aggregate function that calculates the exact area under a curve of numeric
`(x, y)` points.

```sql
AREA(y, x)
```

- Both arguments must be numeric.
- Rows with `NULL` in either argument are ignored.
- The result is `NULL` if there are fewer than two valid points.
- The return type is `DOUBLE`.

[Set up equipment and event samples](/assets/dbms/en/functions/sensors.sql) · [Contents and cleanup](/dbms/sql/functions/sample-data/#sensors)

```sql
SELECT AREA(power_kw, sample_sec)
FROM V2F_POWER_LOG;
```
