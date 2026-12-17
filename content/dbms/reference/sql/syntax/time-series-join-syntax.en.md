---
type: docs
title: 'Time-Series JOIN / TIMESTAMP / TIE'
weight: 81
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/time-series-join-syntax/
---

{{< dbms_since "v9.0.0" >}}

Used in the Standard Edition. In the BNF, ε means omission. expression, column, alias, and
source mean a SELECT expression, a column, an alias, and a table or derived query
respectively. Apply the type, range, and combination restrictions below the BNF together with
it.

## Input Time Axis and Keys

```bnf
<time_source> ::= <source> <alias_opt> <timestamp_opt>
<alias_opt> ::= ε | <alias> | "AS" <alias>
<timestamp_opt> ::= ε | "TIMESTAMP" "(" <column> ")"
<key_condition> ::= <left_key> "=" <right_key>
                  | <key_condition> "AND" <left_key> "=" <right_key>
<column_list> ::= <column> | <column_list> "," <column>
```

For TAG, BASETIME is used when omitted. For an input with no automatic time axis, state the
DATETIME explicitly. Expose a computed time as a column in a derived SELECT, then designate it.
In ON, connect equality comparisons on both sides with AND. NULL keys do not match on equality.
The input WHERE limits the candidates, while the final WHERE filters the selected result. Even
when the final WHERE removes a row, the next candidate is not sought again.
Place WITH SOURCE after the time axis. See [source declaration](../source-provenance-syntax/).

An ambiguous choice at a timestamp raises `ERR-02391`. Use `TIE ERROR` to detect it or specify a
unique, non-NULL order with `TIE FIRST BY` or `TIE LAST BY`. Add an ID if sequence numbers also tie.
[Resolve ties](../../../../troubleshooting/tie-conflict/#tie-policies)

## ASOF / LT / NEAREST

```bnf
<single_time_join> ::= <time_source> <selection> "JOIN" <time_source>
                      "ON" <key_condition> <tolerance_opt> <tie_opt>
<selection> ::= "ASOF" | "LT" | "NEAREST"
<tolerance_opt> ::= ε | "TOLERANCE" <duration_value>
<duration_value> ::= <fixed_duration_literal> | "(" <integer_ns_expression> ")"
<tie_opt> ::= ε | "TIE" "ERROR"
            | "TIE" "FIRST" "BY" <tie_keys>
            | "TIE" "LAST" "BY" <tie_keys>
<tie_keys> ::= <column> | "(" <column_list> ")"
```

| Method | Which right-hand observation is selected |
|---|---|
| ASOF | The latest row at or before the left time |
| LT | The latest row strictly before the left time |
| NEAREST | The row with the smallest absolute time difference, before or after. On a tie, the earlier one |

The left side is kept, and a non-match gives NULLs on the right. The TOLERANCE boundary is
inclusive, and omitting it means no limit. A literal is a fixed duration such as 5s, 200ms, or
1h30m, while a parenthesized expression is integer nanoseconds.
0 allows only an exact match, so a 0 with LT is a non-match. The default TIE is ERROR, and
FIRST/LAST require BY keys that distinguish same-time candidates non-NULL and uniquely.
The reference for a chain of time JOINs is the original left time.

## INTERPOLATE

```bnf
<interpolate_join> ::= <time_source> "INTERPOLATE" "JOIN" <time_source>
                      "ON" <key_condition>
                      "COLUMNS" "(" <column_list> ")"
                      "MAX" "GAP" <duration_value> <tie_opt>
```

COLUMNS are the right-hand numeric scalar and numeric ARRAY columns. Expose an arbitrary
expression as a column of a derived input first. Right-hand output outside the list can query only
the supported direct equality keys.
MAX GAP is positive and applies to the whole span between the two source endpoints. An exact match
is the real observation; otherwise linear interpolation happens only when both endpoints exist and
the span is within the limit. If either side is missing or NULL the result is NULL, and nothing is
extrapolated. A partial NULL is kept on that element.
Integers and floating-point values are promoted to DOUBLE, and a numeric ARRAY to a DOUBLE ARRAY of
the same length.
DECIMAL is widened in precision while preserving its integer digits. Differing actual array
lengths are an error.

A key projected as `SELECT ts, 'A' AS ka` on the left can match the TAG name on the right using
`ON c.ka = s.name`. `MAX GAP` is required. The execution plan and data distribution determine how
many rows are read.
[Interpolate one sensor in a TAG table](../../../../time-series-sql/joins/interpolate/#tag-interpolation)

In-memory matching can use a composite key such as
`ON L.factory_id = R.factory_id AND L.device_id = R.device_id` even when integer types differ.
Derived integer output columns also qualify. Computations inside ON and mixed floating-point or
DECIMAL predicates may use other paths.
[Interpolate across integer types](../../../../time-series-sql/joins/interpolate/#integer-keys)

## WINDOW

```bnf
<window_join> ::= <time_source> "WINDOW" "JOIN" <time_source>
                 "ON" <key_condition>
                 "RANGE" "BETWEEN" <window_bound> "AND" <window_bound>
                 <prevailing_opt> <tie_opt>
<window_bound> ::= "CURRENT" "ROW"
                 | <integer_expression> <window_unit> <direction>
                 | <fixed_duration_literal> <direction>
<direction> ::= "PRECEDING" | "FOLLOWING"
<window_unit> ::= "nanoseconds" | "microseconds" | "milliseconds"
                | "seconds" | "minutes" | "hours" | "days"
<prevailing_opt> ::= ε | "INCLUDE" "PREVAILING" | "EXCLUDE" "PREVAILING"
```

A unit may also be written in the singular. The window includes both ends, and its width can be
given by an integer expression on the left. A negative width is treated as 0 and a NULL boundary as
an empty window. A reversed window and UNBOUNDED are errors. The right side is returned as an
aggregate, and COUNT(*) and COUNT(expr) are 0 for an empty window.
The default is EXCLUDE PREVAILING. INCLUDE adds one row for the state just before the lower bound
when no eligible observation falls on it. TIE handles duplicates among these added representatives.
Rows inside the window are all aggregated, including those at the same time.

## HORIZON

```bnf
<horizon_chain> ::= <time_source> <horizon_joins> <horizon_offsets>
<horizon_joins> ::= <horizon_join> | <horizon_joins> <horizon_join>
<horizon_join> ::= "HORIZON" "JOIN" <time_source>
                  "ON" <key_condition> <tolerance_opt> <tie_opt>
<horizon_offsets> ::= "LIST" "(" <offset_list> ")" "AS" <alias>
                    | "RANGE" "FROM" <offset> "TO" <offset>
                      "STEP" <offset> "AS" <alias>
<offset_list> ::= <offset> | <offset_list> "," <offset>
<offset> ::= "0" | <signed_integer_with_horizon_unit>
```

The offset units are ns/us/ms/s/m/h/d. A value without a unit is allowed only for 0, and
expressions, binds, NULL, and compound durations are rejected. A LIST must increase without
duplicates. The STEP of a RANGE is positive and FROM is at most TO. Values are generated up to and
including TO. The offset is added to each reference time and the row is selected with ASOF, and a
non-match keeps its row too. alias.offset is LONG nanoseconds and alias.timestamp is the queried
DATETIME. Placing one LIST or RANGE after several HORIZONs makes them share the same offsets.

## SPLICE

```bnf
<splice_join> ::= <time_source> "SPLICE" "JOIN" <time_source>
                 "ON" <key_condition> <splice_ties_opt>
<splice_ties_opt> ::= ε | <splice_tie> | <splice_tie> <splice_tie>
<splice_tie> ::= "TIE" <side> "ERROR"
               | "TIE" <side> "FIRST" "BY" <tie_keys>
               | "TIE" <side> "LAST" "BY" <tie_keys>
<side> ::= "LEFT" | "RIGHT"
```

Specify the TIE for each side once. It combines the latest state at the event times of both sides
and keeps the source times. Peers at the same time are paired in logical order, and the
representative that carries forward is chosen with a per-side FIRST or LAST. The default ERROR
diagnoses the case where the representative is genuinely ambiguous. Source rows with a NULL key or
NULL time are preserved with NULLs on the other side.

### SPLICE keys and ties {#splice-key}

Use equality conditions between inputs in `ON`. Combine composite keys with `AND`. Deterministic
scalar expressions using one input per side are allowed. Volatile functions such as `RAND` are
rejected. Directly comparing two same-type columns can enable the
[single-key optimization](../../../../time-series-sql/joins/splice/#key-cost).

`TIE LEFT` and `TIE RIGHT` select the representatives to pair with surplus events or carry forward.
`FIRST` and `LAST` select the first and last rows in that side’s `BY` order.
[Duplicate observations](../../../../time-series-sql/joins/splice/#splice-tie)

## Runnable Examples

Run this after [the common exercise setup for Chapter 14](../../../../time-series-sql/#exercise-setup).

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

See [the full results and edge-case examples per JOIN in 14.1](../../../../time-series-sql/joins/).
