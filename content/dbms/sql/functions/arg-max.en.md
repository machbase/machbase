---
type: dbms
title: ARG_MAX
weight: 209
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Find the ID of the observation with the highest reading. Check how ties are resolved when several readings share the maximum.
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms/functions/setup.sql) · [Check inputs and expected results](/dbms/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT ARG_MAX(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `INTEGER`

**Expected result**  `4`

The maximum reading is 50. The first argument specifies the ID, so the result is the ID of that row, 4.

## Syntax and usage {#reference}

{{< dbms-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_max_call> ::= "ARG_MAX" "(" <value> "," <key> ")"
```

Returns the value of the row with the largest key that is neither NULL nor NaN. On an equal key it
keeps the row entered first.

It preserves the value's type, and keeps DECIMAL precision and scale and the ARRAY payload too.
An empty input is NULL. When the value of the selected row is NULL it is returned as such. The key
may be an integer, a floating-point number, DECIMAL, DATETIME, VARCHAR, or IPv4/IPv6. A BOOL, TEXT,
BINARY, JSON, VECTOR, or ARRAY key is an error.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the examples with real data, NULLs, ties, and types](/dbms/query/aggregates/).

Run the example after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ARG_MAX(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT is NULL.
