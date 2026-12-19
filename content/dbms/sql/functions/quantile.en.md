---
type: dbms
title: QUANTILE
weight: 287
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find a quantile at a specified fraction between 0 and 1.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT QUANTILE(v, 0.5)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `20`

## Syntax and usage {#reference}

{{< dbms-cut >}}

`QUANTILE(value, ratio)` calculates an exact continuous percentile for numeric input.

```sql
QUANTILE(value, ratio)
```

- `value` must be numeric.
- `ratio` must be a constant from `0.0` through `1.0`.
- The return type is `DOUBLE`.
- Uses the same continuous-percentile semantics as `PERCENTILE_CONT`.

[Set up equipment and event samples](/assets/dbms/en/functions/sensors.sql) · [Contents and cleanup](/dbms/sql/functions/sample-data/#sensors)

```sql
SELECT QUANTILE(cpu_usage, 0.75)
FROM V2F_HOST_METRIC;
```
