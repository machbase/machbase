---
type: dbms
title: Choose a time axis and observations for time-series joins
weight: 81
toc: true
description: When an event and a sensor reading have different timestamps, choose a measured value, an interpolation, or an interval aggregate.
aliases:
  - /dbms/reference/sql/syntax/time-series-join-syntax/
  - /dbms-9.0/reference/sql/syntax/time-series-join-syntax/
---

{{< dbms_since "v9.0.0" >}}

In the [shared Standard Edition example](/dbms/query/joins/), an alarm occurs at second 21. The previous reading for the same motor is 324 at second 18, and the next is 484 at second 22. By changing the time condition you can answer different questions from the same input.

| Result needed | Syntax to choose | What to check in the example |
|---|---|---|
| Last observation as of the event | [ASOF / LT](#asof--lt--nearest) | ASOF includes the event timestamp. LT excludes it. |
| Closest reading before or after the event | [NEAREST](#asof--lt--nearest) | The reading of 484 at second 22, after the event at second 21, is eligible. |
| Estimate at second 21 | [INTERPOLATE](#interpolate) | Linear interpolation between the two readings gives 444. |
| Mean of several readings around the event | [WINDOW](#window) | Compare the observation count with the non-NULL value count |
| State one second before, at, and one second after the event | [HORIZON](#horizon) | For each offset, choose the latest observation up to that time |
| Record changes on either side | [SPLICE](#splice) | The previous state can carry forward on the unchanged side. |

In the BNF, `source` is a table or derived query, `alias` names it, and `ε` marks an optional part.

## Input time axis and keys {#input-time-axis-and-keys}

{{< sql_syntax name="timestamp" >}}

{{< sql_syntax name="tie" >}}

```bnf
<time_source> ::= <source> <alias_opt> <timestamp_opt>
<alias_opt> ::= ε | <alias> | "AS" <alias>
<timestamp_opt> ::= ε | "TIMESTAMP" "(" <column> ")"
<key_condition> ::= <left_key> "=" <right_key>
                  | <key_condition> "AND" <left_key> "=" <right_key>
<column_list> ::= <column> | <column_list> "," <column>
```

`TIMESTAMP(column)` selects the **DATETIME column** used to compare times in this input. A TAG table defaults to BASETIME. Specify the timestamp column for inputs with no automatic time axis. This syntax is distinct from declaring a [timestamp without a time zone](/dbms/sql/types/local-timestamp/). Expose a calculated timestamp as a column in a derived SELECT before selecting it. Combine equalities between the two inputs with AND in ON. NULL keys never match by equality. An input WHERE filters candidates and the final WHERE filters selected results. If the final WHERE removes a row, the join does not search for another candidate. Place WITH SOURCE after the time axis. See [Declare the source](/dbms/sql/syntax/source-provenance-syntax/).

An ambiguous choice at a timestamp raises `ERR-02391`. Use `TIE ERROR` to detect it or specify a
unique, non-NULL order with `TIE FIRST BY` or `TIE LAST BY`. Add an ID if sequence numbers also tie.
[Resolve ties](/dbms/troubleshooting/tie-conflict/#tie-policies)

## ASOF / LT / NEAREST {#asof--lt--nearest}

{{< sql_syntax name="asof" >}}

{{< sql_syntax name="lt" >}}

{{< sql_syntax name="nearest" >}}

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

The join keeps left rows and supplies NULL on the right when there is no match. TOLERANCE is inclusive. Omitting it removes the distance limit. Use a fixed-duration literal such as `5s`, `200ms`, or `1h30m`, or a parenthesized expression in integer nanoseconds. For the event at second 21, `TOLERANCE 2s` excludes the ASOF candidate at second 18, three seconds earlier. NEAREST can select the reading at second 22, one second later. A tolerance of 0 allows only exact matches, so LT finds no match. TIE defaults to ERROR. FIRST and LAST need a BY key that uniquely distinguishes tied observations without NULLs. Chained time joins use the timestamp of the initial left input as their reference.

## INTERPOLATE {#interpolate}

{{< sql_syntax name="interpolate" >}}

```bnf
<interpolate_join> ::= <time_source> "INTERPOLATE" "JOIN" <time_source>
                      "ON" <key_condition>
                      "COLUMNS" "(" <column_list> ")"
                      "MAX" "GAP" <duration_value> <tie_opt>
```

Specify numeric or numeric ARRAY columns from the right in `COLUMNS`. For readings of 324 at second 18 and 484 at second 22, the value at second 21 is `324 + (484 - 324) × 3/4 = 444`. `MAX GAP 4s` allows interpolation. `MAX GAP 3s` returns NULL because the observations are four seconds apart. Expose expressions as columns of a derived input first. Outside the list, the only right-side outputs allowed are supported direct equality keys. `MAX GAP` must be positive and applies to the entire distance between the two observations. An exact match supplies the measured value. Otherwise interpolation needs both endpoints within the gap limit. A missing or NULL endpoint gives NULL. There is no extrapolation. Partial NULLs in arrays are retained at their positions. Integers and floating-point values are promoted to DOUBLE, and numeric arrays to DOUBLE arrays of the same length. DECIMAL precision expands while retaining the integer digits. Different actual array lengths cause an error.

A key projected as `SELECT ts, 'A' AS ka` on the left can match the TAG name on the right using
`ON c.ka = s.name`. `MAX GAP` is required. The execution plan and data distribution determine how
many rows are read.
[Interpolate one sensor in a TAG table](/dbms/query/joins/interpolate/#tag-interpolation)

In-memory matching can use a composite key such as
`ON L.factory_id = R.factory_id AND L.device_id = R.device_id` even when integer types differ.
Derived integer output columns also qualify. Computations inside ON and mixed floating-point or
DECIMAL predicates may use other paths.
[Interpolate across integer types](/dbms/query/joins/interpolate/#integer-keys)

## WINDOW {#window}

{{< sql_syntax name="window" >}}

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

Singular unit names are also accepted. A window includes both endpoints. Its width can come from an integer expression on the left. A negative width becomes 0 and a NULL boundary produces an empty window. Reversed windows and UNBOUNDED cause errors. The right side returns aggregates. COUNT(*) and COUNT(expr) both return 0 for an empty window. The default is EXCLUDE PREVAILING. INCLUDE adds one state row immediately before the lower bound when there is no eligible observation at that bound. TIE resolves duplicates for the added representative. All rows inside the window contribute, including rows at the same timestamp. If rows exist but their readings are NULL, `COUNT(*)` counts the rows while `COUNT(reading)` skips those values. Compare the [example that includes the state preceding a window](/dbms/query/joins/window/#example-5).

## HORIZON {#horizon}

{{< sql_syntax name="horizon" >}}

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

The diagram shows the `LIST` form. Applying `LIST(-1s, 0, 1s) AS h` to the event at second 21 looks up the state at seconds 20, 21, and 22. Unlike the [RANGE form](/dbms/query/joins/horizon/), LIST lets you choose each offset explicitly.

The offset units are ns/us/ms/s/m/h/d. A value without a unit is allowed only for 0, and
expressions, binds, NULL, and compound durations are rejected. A LIST must increase without
duplicates. The STEP of a RANGE is positive and FROM is at most TO. Values are generated up to and
including TO. The offset is added to each reference time and the row is selected with ASOF, and a
non-match keeps its row too. alias.offset is LONG nanoseconds and alias.timestamp is the queried
DATETIME. Placing one LIST or RANGE after several HORIZONs makes them share the same offsets.

## SPLICE {#splice}

{{< sql_syntax name="splice" >}}

```bnf
<splice_join> ::= <time_source> "SPLICE" "JOIN" <time_source>
                 "ON" <key_condition> <splice_ties_opt>
<splice_ties_opt> ::= ε | <splice_tie> | <splice_tie> <splice_tie>
<splice_tie> ::= "TIE" <side> "ERROR"
               | "TIE" <side> "FIRST" "BY" <tie_keys>
               | "TIE" <side> "LAST" "BY" <tie_keys>
<side> ::= "LEFT" | "RIGHT"
```

For instance, the [event at second 21](/dbms/query/joins/splice/#example-3) carries forward to motor readings at seconds 22, 24, and 28, so its event ID appears four times. Count events in the original event table when you need the number of occurrences.

Specify the TIE for each side once. It combines the latest state at the event times of both sides
and keeps the source times. Peers at the same time are paired in logical order, and the
representative that carries forward is chosen with a per-side FIRST or LAST. The default ERROR
diagnoses the case where the representative is genuinely ambiguous. Source rows with a NULL key or
NULL time are preserved with NULLs on the other side.

### SPLICE keys and ties {#splice-key}

Use equality conditions between inputs in `ON`. Combine composite keys with `AND`. Deterministic
scalar expressions using one input per side are allowed. Volatile functions such as `RAND` are
rejected. Directly comparing two same-type columns can enable the
[single-key optimization](/dbms/query/joins/splice/#key-cost).

`TIE LEFT` and `TIE RIGHT` select the representatives to pair with surplus events or carry forward.
`FIRST` and `LAST` select the first and last rows in that side’s `BY` order.
[Duplicate observations](/dbms/query/joins/splice/#splice-tie)

## Runnable examples {#runnable-examples}

Run after [preparing the shared sample data](/dbms/query/#exercise-setup).

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

| Event time (s) | Selected time (s) | Value | Reason |
|---:|---:|---:|---|
| 10 | 10 | 100 | Reading at the same instant |
| 21 | 18 | 324 | Latest preceding reading, three seconds earlier |
| 60 | NULL | NULL | The last reading at second 50 is outside the 5-second tolerance. |

These are three of the six rows. See [Full results and tolerance boundaries](/dbms/query/joins/asof/#example-1).
