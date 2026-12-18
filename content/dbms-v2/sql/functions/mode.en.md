---
type: dbms-v2
title: MODE
weight: 271
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find the most frequent reading.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT MODE(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `20`

## Syntax and usage {#reference}

{{< v2-cut >}}

`MODE(value)` returns the most frequent numeric value in the input set.

```sql
MODE(value)
```

- `value` must be numeric.
- `NULL` values are ignored.
- If several values have the same highest frequency, the function returns the smallest.
- The return type is `DOUBLE`.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT MODE(alarm_code)
FROM V2F_EVENT_LOG;
```
