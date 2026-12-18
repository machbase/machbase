---
type: dbms-v2
title: APPROX_PERCENTILE
weight: 207
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Estimate a percentile over a large set of readings. Compare it with PERCENTILE_CONT or PERCENTILE_DISC when you need an exact cutoff.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT APPROX_PERCENTILE(v, 0.95)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `45.5`

Even a small sample can produce an estimate that differs from the exact percentile. Compare results for your input distribution.

See also · [APPROX_MEDIAN](/dbms-v2/sql/functions/approx-median/) · [APPROX_P05](/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/dbms-v2/sql/functions/approx-p90/) · [APPROX_P95](/dbms-v2/sql/functions/approx-p95/)

## Syntax and usage {#reference}

{{< v2-cut >}}

```
APPROX_PERCENTILE
APPROX_MEDIAN
APPROX_P05
APPROX_P10
APPROX_P90
APPROX_P95
```

These functions approximate percentiles using a bounded summary instead of sorting every raw value.
They are useful for very large datasets when a small error is acceptable.

```sql
APPROX_PERCENTILE(value, ratio)
APPROX_MEDIAN(value)
APPROX_P05(value)
APPROX_P10(value)
APPROX_P90(value)
APPROX_P95(value)
```

- `value` must be numeric.
- `ratio` must be a constant from `0.0` through `1.0`.
- The return type is `DOUBLE`.
- `NULL` values are ignored.

`APPROX_MEDIAN(value)` is the approximate median. `APPROX_P05`, `APPROX_P10`, `APPROX_P90`, and
`APPROX_P95` are shorthands for common percentiles.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT APPROX_PERCENTILE(latency_ms, 0.95) AS ap95,
       APPROX_MEDIAN(latency_ms) AS amedian,
       APPROX_P05(latency_ms) AS ap05
FROM V2F_API_LOG;
```
