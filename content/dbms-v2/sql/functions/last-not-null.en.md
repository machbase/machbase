---
type: dbms-v2
title: LAST_NOT_NULL
weight: 257
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find the last available reading even when the latest batch ends with missing values.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT LAST_NOT_NULL(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `50`

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<last_not_null_call> ::= "LAST_NOT_NULL" "(" <value> ")"
```

Returns the last non-NULL value in input order. Specify a deterministic input order with a sorted
derived query.

It preserves the value's type, and keeps DECIMAL precision and scale and the ARRAY payload too.
An empty input is NULL. When every value is NULL the result is NULL. A FLOAT or DOUBLE NaN or Inf
value is distinguished from SQL NULL.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the examples with real data, NULLs, ties, and types](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT LAST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT is 40.
