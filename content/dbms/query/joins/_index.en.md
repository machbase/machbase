---
type: dbms
title: Choose a time-series JOIN
weight: 10
toc: true
description: For the same alarm at 21 seconds, compare the preceding reading, the nearest reading, and the interpolated value.
aliases:
  - /dbms/time-series-sql/joins/
  - /dbms-9.0/time-series-sql/joins/
---

{{< dbms_since "v9.0.0" >}}

A **time-series join** matches rows from two datasets by the relationship between their
timestamps. An alarm rarely coincides exactly with a sensor reading. Choose a rule based on
whether you need the preceding measurement, the nearest one on either side or an estimate at the
instant of the alarm.

{{< dbms-lab "join" "Compare seven JOINs for one event" >}}

Select **21 seconds**, when alarm 2 occurred, and switch between join types. The previous reading was 324 at 18 seconds and the next was 484 at 22 seconds. Each of the following results answers a different question.

| Question at 21 seconds | Method | Result in this exercise |
|---|---|---|
| What is the last reading up to this time? | [ASOF](/dbms/query/joins/asof/) | 324 at 18 s |
| What if we exclude readings at the exact event time? | [LT](/dbms/query/joins/lt/) | 324 at 18 s. Try 10 s to see the difference from ASOF. |
| Which reading is closest in time? | [NEAREST](/dbms/query/joins/nearest/) | 484 at 22 s, one second later |
| What value lies on the line between the readings? | [INTERPOLATE](/dbms/query/joins/interpolate/) | An estimate of 444 between 18 and 22 s |
| What is the average over the preceding 60 seconds? | [WINDOW](/dbms/query/joins/window/) | About 129.143 across 7 readings |
| What was the state one minute before, at, and one minute after the alarm? | [HORIZON](/dbms/query/joins/horizon/) | The last values available at each time are NULL, 324, and 2500 |
| Which readings occurred before the next alarm? | [SPLICE](/dbms/query/joins/splice/) | Initial state 324 and new readings 484, 576, 784 |
| Which pairs have exactly matching times? | [Ordinary JOIN](/dbms/query/joins/ordinary/) | No match at 21 s when both name and timestamp must match |

Before switching joins, check **what each timestamp represents**. If one side records device measurement time and the other records arrival at the server, network delay affects the gap. Check units, time zones, and device clocks before joining the two inputs.

## Common Exercise Data {#common-exercise-data}

First run `setup.sql` from the [shared exercise setup](/dbms/query/#exercise-setup). Both `TS13_EVENT` and `TS13_MOTOR` use `edu27_main` for `NAME`. The tables show seconds since January 1, 2027 at 00:00:00 (+09:00). The EVENT values count the alarms from 1 to 6. The MOTOR values are the elapsed seconds squared. IDs and timestamps differ. For instance, alarm 2 occurs at 21 seconds and motor reading 107 at 18 seconds.

| EVENT_S | VALUE |
| --- | --- |
| 10 | 1 |
| 21 | 2 |
| 30 | 3 |
| 41 | 4 |
| 46 | 5 |
| 60 | 6 |

| MOTOR_S | VALUE |
| --- | --- |
| 0 | 0 |
| 4 | 16 |
| 8 | 64 |
| 10 | 100 |
| 12 | 144 |
| 16 | 256 |
| 18 | 324 |
| 22 | 484 |
| 24 | 576 |
| 28 | 784 |
| 30 | 900 |
| 32 | 1024 |
| 36 | 1296 |
| 38 | 1444 |
| 42 | 1764 |
| 44 | 1936 |
| 48 | 2304 |
| 50 | 2500 |


## Input Time Axis {#input-time-axis}

TAG tables use BASETIME by default. For LOG tables and derived SELECTs, declare `TIMESTAMP(time_column)` after the alias. In `TS13_TIES r TIMESTAMP(TIME)`, `r` is the input alias and `TIME` is a DATETIME column. Naming a string or integer column TIME does not make it a time axis. Use [SOURCE and PROVENANCE](/dbms/query/provenance/) to specify observation IDs and time corrections.

## Choosing a Method {#choosing-a-method}

| Purpose | Method | Result per reference event |
|---|---|---|
| Last reading at or before the event | ASOF | One right-hand row, or NULL |
| Last reading strictly before the event | LT | One right-hand row, or NULL |
| Nearest reading on either side | NEAREST | One right-hand row, or NULL |
| Estimate between readings | INTERPOLATE | Exact reading, interpolated value, or NULL |
| Statistics around the event | WINDOW | Aggregate over the window |
| State at multiple offsets | HORIZON | One row per offset |
| Every eligible combination | Ordinary JOIN | The combinations that satisfy the predicate |
| The state whenever either side changes | SPLICE | One row for each time either side changes |

## Keys and Tolerance {#keys-and-tolerance}

The ON of ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, and SPLICE connects equality comparisons on both sides' keys with AND. Filter value predicates on the input in a source subquery and use the final WHERE as a result filter. NULL keys do not match on equality. SPLICE preserves source events with a NULL key or NULL time together with NULLs on the other side.

The TOLERANCE of ASOF, LT, and NEAREST is the permitted time difference between two observations, and its boundary is inclusive. Use a fixed duration such as `5s`, `200ms`, or `1ns`. An integer expression in parentheses is nanoseconds. The default unit of the time axis is nanoseconds, so a unitless integer is never guessed to mean seconds.

| Time condition | What is compared | Only one side available |
|---|---|---|
| `NEAREST … TOLERANCE` | Distance from the reference time to the nearest observation | Use the observation if within tolerance |
| `INTERPOLATE … MAX GAP` | Full gap between the two observations | NULL unless there is an exact match |

[Compare both methods on one dataset](/dbms/query/joins/interpolate/#nearest-or-interpolate)

For an INTERPOLATE JOIN with a time predicate that limits candidate observations on the right TAG table, see the [time filter example](/dbms/query/joins/interpolate/#prefilter).

At each left-hand time, ASOF finds the preceding or matching observation, NEAREST the closest one, and INTERPOLATE an interpolated or exact value. [SPLICE](/dbms/query/joins/splice/#single-key) also includes events occurring only on the right and retains the original readings and times on both sides.

When factories reuse device numbers, include both factory and device in the key. INTERPOLATE JOIN supports direct comparison of integer columns of different widths or signedness. [Identify a device within its factory](/dbms/query/joins/interpolate/#factory-device)

When `ASOF`, `LT`, or `NEAREST` needs one row and several candidates share the chosen timestamp, you may see `ERR-02391`. Detect duplicates with `TIE ERROR`, or supply a unique, non-NULL ordering key to `TIE FIRST BY` or `TIE LAST BY`. If sequence numbers repeat, add the ID as a secondary key.

[WINDOW](/dbms/query/joins/window/) includes every observation in its window, even when several have the same timestamp. Specify the [SPLICE tie policy](/dbms/query/joins/splice/#splice-tie) separately for each side. [Resolve ties](/dbms/troubleshooting/tie-conflict/#tie-policies)

## Combining a READ Input with a Stored Table {#combining-a-read-input-with-a-stored-table}

Use `TIMESTAMP(column)` to designate the DATETIME column from READ. Put the device and session keys in ON. For candidates at the same time, set a TIE rule using a key that defines their logical order. See [Join file observations with a stored table](/dbms/files/read/analysis-load/#read-storage-join).

## Reference {#reference}

For the clause order and argument restrictions, see [the full BNF of time-series JOIN, TIMESTAMP, and TIE](/dbms/sql/syntax/time-series-join-syntax/).
