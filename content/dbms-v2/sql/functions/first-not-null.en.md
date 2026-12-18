---
type: dbms-v2
title: FIRST_NOT_NULL
weight: 241
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Select the first non-NULL observation in an ordered set of readings, even when the first row is NULL.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT FIRST_NOT_NULL(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `10`

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<first_not_null_call> ::= "FIRST_NOT_NULL" "(" <value> ")"
```

Returns the first non-NULL value in input order. It does not sort the input by time automatically.

It preserves the value's type, and keeps DECIMAL precision and scale and the ARRAY payload too.
An empty input is NULL. When every value is NULL the result is NULL. A FLOAT or DOUBLE NaN or Inf
value is distinguished from SQL NULL.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the examples with real data, NULLs, ties, and types](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT FIRST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT is 20.
