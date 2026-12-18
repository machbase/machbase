---
type: dbms-v2
title: PERCENTILE_CONT
weight: 282
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Compute a continuous percentile by interpolating between values when needed.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT PERCENTILE_CONT(v, 0.75)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `27.5`

See also · [PERCENTILE_DISC](/dbms-v2/sql/functions/percentile-disc/)

## Syntax and usage {#reference}

{{< v2-cut >}}

Aggregate functions calculating exact percentiles for numeric input.

```sql
PERCENTILE_CONT(value, ratio)
PERCENTILE_DISC(value, ratio)
```

- `value` must be numeric.
- `ratio` must be a constant from `0.0` through `1.0`.
- `PERCENTILE_CONT` interpolates between adjacent sorted values when needed.
- `PERCENTILE_DISC` selects an observed value at the target rank.
- Both return `DOUBLE`.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT PERCENTILE_CONT(latency_ms, 0.95) AS pcont95,
       PERCENTILE_DISC(latency_ms, 0.95) AS pdisc95
FROM V2F_API_LOG;
```
