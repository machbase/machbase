---
type: docs
title: 'SUBSAMPLE'
weight: 84
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/subsample-syntax/
---

{{< dbms_since "v8.9.0" >}}

Used in the Standard Edition. In the BNF, ε means omission. expression, column, alias, and
source mean a SELECT expression, a column, an alias, and a table or derived query
respectively. Apply the type, range, and combination restrictions below the BNF together with
it.
## BNF

```bnf
<subsample_opt> ::= ε | "SUBSAMPLE" <method> <null_mode_opt>
<method> ::= "lttb" "(" <value> "," <target> <gap_opt> ")"
            | "minmax" "(" <value> "," <target> ")"
            | "m4" "(" <value> "," <target> ")"
            | "uniform" "(" <target> ")"
            | "cadence" "(" <stride> <seed_opt> ")"
            | "sdt" "(" <value> "," <compdev> ")"
<gap_opt> ::= ε | "," <gap_string>
<seed_opt> ::= ε | "," <integer_seed> | "," "NULL"
<null_mode_opt> ::= ε | "RESPECT" "NULLS" | "IGNORE" "NULLS"
```

Write it after WHERE, GROUP/SAMPLE/FILL, and the window computation, and before the final ORDER BY
or LIMIT.

The clause form requires the reference time column to be included directly in the SELECT. After a
SAMPLE, the bucket time is the reference. It keeps the values and NULLs of the selected source
rows and never creates interpolated values.

| Argument | Range and meaning |
|---|---|
| value | An integer, FLOAT, or DOUBLE numeric expression. The value-based algorithms do not support a DECIMAL argument |
| target | An integer statement constant from 2 to 2147483647, or a supported integer bind |
| stride | An integer statement constant from 1 to 2147483647, or a supported integer bind |
| gap_string | A string of a positive integer and a single-letter s/m/h/d unit, such as '2s'. ms, us, and ns are rejected |
| compdev | A finite numeric constant of 0 or more. A bind is rejected |
| seed | A reproducible integer seed. Omission means offset 0, and a literal NULL means a per-execution choice. A bind NULL is an error |

RESPECT/IGNORE NULLS and PARTITION BY apply to SDT. The default is RESPECT NULLS.
SDT cannot be combined with a JOIN, GROUP BY, SAMPLE BY, or DISTINCT at the same level, so build a
derived input first. When an LTTB gap splits the range, or when selected rows overlap in MINMAX or
M4, the number of returned rows can differ from target. LTTB, MINMAX, and M4 exclude NULL times and
NULL, NaN, and Inf values.
UNIFORM and CADENCE count rows regardless of value. The separate DECIMAL and ARRAY payloads of a
selected row are preserved.

## The Window Function Form

```bnf
<keep_expression> ::= <window_method> <null_mode_opt> "OVER" "("
                      <partition_opt> "ORDER" "BY" <sort_list> ")"
<window_method> ::= "lttb" "(" <timestamp> "," <value> "," <target> <gap_opt> ")"
                   | "minmax" "(" <timestamp> "," <value> "," <target> ")"
                   | "m4" "(" <timestamp> "," <value> "," <target> ")"
                   | "uniform" "(" <target> ")"
                   | "cadence" "(" <stride> <seed_opt> ")"
                   | "sdt" "(" <timestamp> "," <value> "," <compdev> ")"
<partition_opt> ::= ε | "PARTITION" "BY" <expression_list>
```

It returns a BOOL per original row indicating whether that row was selected. ORDER BY is required,
and for lttb, minmax, m4, and sdt every sort key must be ASC. Do not also specify a ROWS or RANGE
frame.
Apply a filter on the window result in the outer SELECT. The notation for the partition and sort
lists follows [the OVER syntax](../window-function-over-syntax/#rows-bnf).

## Runnable Examples

Run this after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```
```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

See [13.4 Per-algorithm figures and full results](../../../../time-series-sql/subsample/) and
[further uses of the window form](../../../../time-series-sql/sampling-advanced/).
