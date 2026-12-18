---
type: dbms-v2
title: TOP_K
weight: 314
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find the most frequent values and their counts.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT TOP_K(v, 2)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `VARCHAR`

**Expected result**  `20:2,10:1`

The value 20 occurs twice. Among the remaining values with equal frequencies, the smaller value, 10, comes first.

## Syntax and usage {#reference}

{{< v2-cut >}}

`TOP_K(value, k)` returns the `k` most frequent numeric values as a `value:count` string.

```sql
TOP_K(value, k)
```

- `value` must be numeric.
- `k` must be a positive integer constant.
- `NULL` values are ignored.
- The return type is `VARCHAR`.
- Results are ordered by descending frequency, then ascending value for ties.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT TOP_K(alarm_code, 3)
FROM V2F_EVENT_LOG;
```

The six alarm codes are 1, 2, 2, 3, 2, and 1. The result lists the most frequent codes first.

```text
2:3,1:2,3:1
```

For example, `2:3` means that code 2 occurred three times. A different input with 532 instances of code 101, 317 of 205, and 90 of 301 would display `101:532,205:317,301:90`.
