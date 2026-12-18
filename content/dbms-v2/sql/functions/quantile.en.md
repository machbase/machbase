---
type: dbms-v2
title: QUANTILE
weight: 287
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find a quantile at a specified fraction between 0 and 1.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT QUANTILE(v, 0.5)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `20`

## Syntax and usage {#reference}

{{< v2-cut >}}

`QUANTILE(value, ratio)` calculates an exact continuous percentile for numeric input.

```sql
QUANTILE(value, ratio)
```

- `value` must be numeric.
- `ratio` must be a constant from `0.0` through `1.0`.
- The return type is `DOUBLE`.
- Uses the same continuous-percentile semantics as `PERCENTILE_CONT`.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT QUANTILE(cpu_usage, 0.75)
FROM V2F_HOST_METRIC;
```
