---
type: dbms
title: Select observations with SUBSAMPLE
weight: 84
toc: true
description: Choose points for a chart while preserving original times and values. Distinguish the target row count, interval, and allowed deviation.
aliases:
  - /dbms/reference/sql/syntax/subsample-syntax/
  - /dbms-9.0/reference/sql/syntax/subsample-syntax/
---

{{< dbms_since "v9.0.0" >}}

Use the `SUBSAMPLE` clause in Standard Edition to return only selected rows. To see the input alongside each selection flag first, use the [window function form](#the-window-function-form).

| Desired result | Selection criterion |
|---|---|
| Preserve large changes on a chart | Target count and optional gap for [LTTB](/dbms/query/subsample/lttb/) |
| Extremes or endpoints of each interval | [MINMAX](/dbms/query/subsample/minmax/), [M4](/dbms/query/subsample/m4/) |
| Sample source rows evenly by position | Target count for [UNIFORM](/dbms/query/subsample/uniform/), row stride for [CADENCE](/dbms/query/subsample/cadence/) |
| Select by allowed deviation | Deviation for [SDT](/dbms/query/subsample/sdt/) |

In the BNF, `ε` means the clause can be omitted.

## BNF {#bnf}

{{< sql_syntax name="subsample" >}}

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

In a SELECT statement, write `SUBSAMPLE` after `HAVING` and before `WITH PROVENANCE`, the final `ORDER BY`, and `LIMIT`. Sampling follows filtering, aggregation, and window calculations.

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

RESPECT NULLS, IGNORE NULLS, and PARTITION BY apply to SDT. The default is RESPECT NULLS. SDT cannot share a query level with JOIN, GROUP BY, SAMPLE BY, or DISTINCT. Build a derived input first. The result count may differ from target if an LTTB gap creates separate segments or MINMAX or M4 selects the same row more than once. LTTB, MINMAX, and M4 exclude NULL timestamps and NULL, NaN, and Inf values. UNIFORM and CADENCE count rows regardless of their values. Other DECIMAL or ARRAY values in the selected rows pass through unchanged.

## The window function form {#the-window-function-form}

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
lists follows [the OVER syntax](/dbms/sql/syntax/window-function-over-syntax/#rows-bnf).

## Runnable examples {#runnable-examples}

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```
The preceding query returns only selected rows. The next example first calculates a `KEEP` flag on each row, then filters for true in the outer query.

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

Both queries return `(ID, V)` pairs `(0, 0)`, `(3, 7)`, `(4, -1)`, and `(7, 3)`. See the [diagrams and full results by algorithm](/dbms/query/subsample/) and [further window function examples](/dbms/query/sampling-advanced/).
