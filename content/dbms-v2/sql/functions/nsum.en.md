---
type: dbms-v2
title: NSUM
weight: 275
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Add readings of different magnitudes with error compensation. Compare the result with a simple sum of the same input.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT NSUM(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `100`

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

```bnf
<nsum_call> ::= "NSUM" "(" <value> ")"
```

Compensates with the Neumaier algorithm for the accumulated error of values of differing
magnitudes.

The input numbers are converted to DOUBLE and the result is a DOUBLE as well. NULL and non-finite
inputs are excluded.
With no valid input, or when the accumulation or the final result is non-finite, the result is NULL.
Integers and DECIMALs are likewise subject to the precision limits of the DOUBLE conversion, and an
exact sum is not guaranteed for every input.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the examples with real data, NULLs, ties, and types](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT NSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT is 1.
