---
type: dbms
title: Selection window functions and SUBSAMPLE
weight: 25
toc: true
description: Choose whether to flag representative points in the full result or return only the selected rows.
aliases:
  - /dbms/reference/sql/functions/subsample/
  - /dbms-9.0/reference/sql/functions/subsample/
---

Compare the points selected from the same signal by [six methods](/dbms/query/subsample/). Use the BOOL flags if your application needs to know which points were selected. For a chart that needs fewer rows in transit, consider the SUBSAMPLE clause.

{{< dbms_since "v9.0.0" >}}

These are window functions that return a BOOL on each source row indicating whether it was
selected. The clause form of SUBSAMPLE omits the time argument and returns only the selected rows.
The syntax below is the window function call form.

## Compare selections on the same eight rows {#compare-selections-on-the-same-eight-rows}

Use `TS13_SUB` from the [shared time-series data](/dbms/query/#exercise-setup). The first query below returns **all eight rows** with a selection flag. The second returns **only the four selected rows** using the same criterion.

```sql
SELECT id, v, LTTB(time, v, 4) OVER (ORDER BY time) AS keep
FROM TS13_SUB ORDER BY time;

SELECT id, time, v FROM TS13_SUB TIMESTAMP(time)
SUBSAMPLE LTTB(v, 4) ORDER BY time;
```

| What to check | Result |
|---|---|
| IDs where `keep` is true | 0, 3, 4, 7 |
| IDs where `keep` is false | 1, 2, 5, 6 |
| IDs returned by `SUBSAMPLE` | 0, 3, 4, 7 |

The first query helps you highlight selected points over the original signal. Use the second to retrieve just the rows to send to a chart. Ties in sort keys and splitting input into multiple intervals can affect selection and row counts. Check the [common rules](#subsample-function-rules).

{{< dbms-lab "samples" "Change the selection criteria on the same data" >}}

## LTTB {#lttb}

```bnf
<lttb_call> ::= "LTTB" "(" <timestamp> "," <value> "," <target> ")"
                | "LTTB" "(" <timestamp> "," <value> "," <target> "," <gap> ")"
```

For large inputs the area comparison uses candidates preselected by MinMax. [LTTB](/dbms/query/subsample/lttb/#preselection)

Selects inflections by triangle area. Preserving both ends of the ranges split by gap can exceed
target.
Specify OVER (ORDER BY ...) after the call. The return type is BOOL. The argument ranges and the
NULL and ordering restrictions follow [the common rules](#subsample-function-rules).

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ID FROM (
    SELECT ID,LTTB(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

The selected IDs are 0, 3, 4, and 7.

## MINMAX {#minmax}

```bnf
<minmax_call> ::= "MINMAX" "(" <timestamp> "," <value> "," <target> ")"
```

Selects the minimum and maximum source rows per time range. It does not necessarily preserve the
end observations.
Specify OVER (ORDER BY ...) after the call. The return type is BOOL. The argument ranges and the
NULL and ordering restrictions follow [the common rules](#subsample-function-rules).

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ID FROM (
    SELECT ID,MINMAX(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

The selected IDs are 0, 3, 4, and 5.

## M4 {#m4}

```bnf
<m4_call> ::= "M4" "(" <timestamp> "," <value> "," <target> ")"
```

After duplicates are removed, at most `target` rows are returned in time order, so the final row can be omitted. See [M4](/dbms/query/subsample/m4/#target-cap).

Selects the first, last, minimum, and maximum rows per range, keeping the same row only once.
Specify OVER (ORDER BY ...) after the call. The return type is BOOL. The argument ranges and the
NULL and ordering restrictions follow [the common rules](#subsample-function-rules).

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ID FROM (
    SELECT ID,M4(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

The selected IDs are 0, 3, 4, and 7.

## UNIFORM {#uniform}

```bnf
<uniform_call> ::= "UNIFORM" "(" <target> ")"
```

Selects row positions evenly regardless of value. An input of target rows or fewer is preserved in
full, including both ends.
Specify OVER (ORDER BY ...) after the call. The return type is BOOL. The argument ranges and the
NULL and ordering restrictions follow [the common rules](#subsample-function-rules).

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ID FROM (
    SELECT ID,UNIFORM(4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

The selected IDs are 0, 2, 5, and 7.

To filter after sampling use `WHERE KEEP AND ID < 5` in the outer SELECT. [Compare filter placement](/dbms/query/sampling-advanced/#keep-filter)

## CADENCE {#cadence}

```bnf
<cadence_call> ::= "CADENCE" "(" <stride> ")"
                | "CADENCE" "(" <stride> "," <seed> ")"
```

Selects by row spacing. With seed omitted the offset is 0, and the last row is preserved as well.
When stride is larger than the input count, only the first row is selected.
Specify OVER (ORDER BY ...) after the call. The return type is BOOL. The argument ranges and the
NULL and ordering restrictions follow [the common rules](#subsample-function-rules).

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ID FROM (
    SELECT ID,CADENCE(3) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

The selected IDs are 0, 3, 6, and 7.

## SDT {#sdt}

```bnf
<sdt_call> ::= "SDT" "(" <timestamp> "," <value> "," <compdev> ")"
```

For positive `compdev` the linear reconstruction error bound is `2 × compdev`. [SDT](/dbms/query/subsample/sdt/#linear-error)

Reduces observations along straight stretches using a tolerance expressed in value units. The
default is RESPECT NULLS, and IGNORE NULLS can also be specified.
Specify OVER (ORDER BY ...) after the call. The return type is BOOL. The argument ranges and the
NULL and ordering restrictions follow [the common rules](#subsample-function-rules).

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ID FROM (
    SELECT ID,SDT(TIME,V,0) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

The selected IDs are all of 0 through 7.

## Common rules {#subsample-function-rules}

target is an integer statement constant from 2 to 2147483647, and stride from 1 to 2147483647, or a
supported bind.
gap is a string of a positive integer and an s/m/h/d unit, such as '2s'. compdev is a finite
constant of 0 or more, and a bind is rejected. seed is an integer. A NULL literal means a
per-execution choice and a NULL bind is an error.
The timestamp of LTTB, MINMAX, M4, and SDT is an explicit time argument, and every sort key must be
ASC.
PARTITION BY and RESPECT/IGNORE NULLS are used with SDT. A separate ROWS or RANGE frame is not
supported. The value-based algorithms do not support DECIMAL input, and LTTB, MINMAX, and M4
exclude NULL times and NULL, NaN, and Inf values from the candidates. UNIFORM and CADENCE count
rows regardless of value. Write the WHERE that filters the selection result in the outer SELECT.

See [the full BNF of the SUBSAMPLE clause and the window form](/dbms/sql/syntax/subsample-syntax/).

## Runnable examples {#runnable-examples}

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```
