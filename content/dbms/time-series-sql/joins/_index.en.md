---
type: docs
title: '14.1 Time-Series JOIN'
weight: 10
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/
---

{{< dbms_since "v9.0.0" >}}

Machine events and sensor measurements are recorded at different times, so rows whose times match
exactly are rare.
Getting "the rotation speed at the moment the alarm sounded" with an ordinary JOIN means deriving
the maximum time per group and then joining again.

A time-series JOIN links two observations directly using the keys and the designated time.
Choose the method according to whether you need **a single row of state at that moment**, **a
computed estimate**, or **statistics over a whole span**. Start from the "Choosing a Method" table
below.

| Topic |
|---|
| [14.1.1 ASOF JOIN: the state just before an event](./asof/) |
| [14.1.2 LT JOIN: the preceding state, excluding the same time](./lt/) |
| [14.1.3 NEAREST JOIN: the nearest observed value](./nearest/) |
| [14.1.4 INTERPOLATE JOIN: linear interpolation between measurements](./interpolate/) |
| [14.1.5 WINDOW JOIN: aggregation over an event's time window](./window/) |
| [14.1.6 HORIZON JOIN: querying several offset times](./horizon/) |
| [14.1.7 Comparing an ordinary JOIN with a time-series JOIN](./ordinary/) |
| [14.1.8 SPLICE JOIN: the change points of both sides](./splice/) |

## Common Exercise Data

Run the setup.sql from [the common exercise setup](../#exercise-setup) first.
The NAME in both TS13_EVENT and TS13_MOTOR is edu27_main. The VALUE of EVENT is the occurrence
order 1 to 6, and the VALUE of MOTOR is the square of the seconds elapsed from the reference.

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


## Input Time Axis

TAG uses BASETIME by default. For LOG and derived SELECTs, declare TIMESTAMP(DATETIME column)
after the alias. A string or integer column merely named TIME is not treated as the time axis
automatically.
To state the source observation IDs and clock correction information, use
[SOURCE and PROVENANCE](../provenance/).

## Choosing a Method

| Purpose | Method | Result per reference event |
|---|---|---|
| The state known up to now | ASOF | One right-hand row, or NULL |
| Excluding exactly the same time | LT | One right-hand row, or NULL |
| The nearest measurement before or after | NEAREST | One right-hand row, or NULL |
| An estimate between measurements | INTERPOLATE | An interpolated value, or NULL |
| Statistics over the surrounding span | WINDOW | The aggregate over the window |
| The state at several offsets | HORIZON | One row per offset |
| Every eligible combination | Ordinary JOIN | The combinations that satisfy the predicate |
| The state whenever either side changes | SPLICE | Rows on the event axes of both sides |

## Keys and Tolerance

The ON of ASOF, LT, NEAREST, INTERPOLATE, WINDOW, HORIZON, and SPLICE connects equality
comparisons on both sides' keys with AND. Filter value predicates on the input in a source
subquery and use the final WHERE as a result filter. NULL keys do not match on equality. SPLICE
preserves source events with a NULL key or NULL time together with NULLs on the other side.

The TOLERANCE of ASOF, LT, and NEAREST is the permitted time difference between two observations,
and its boundary is inclusive.
Use a fixed duration such as `5s`, `200ms`, or `1ns`. An integer expression in parentheses is
nanoseconds.
The default unit of the time axis is nanoseconds, so a unitless integer is never guessed to mean
seconds.

| Time condition | What is compared | Only one side available |
|---|---|---|
| `NEAREST … TOLERANCE` | Distance from the reference time to the nearest observation | Use the observation if within tolerance |
| `INTERPOLATE … MAX GAP` | Full gap between the two observations | NULL unless there is an exact match |

[Compare both methods on one dataset](./interpolate/#nearest-or-interpolate)

For an INTERPOLATE JOIN with a time predicate that limits candidate observations on the right TAG
table, see the [time filter example](./interpolate/#prefilter).

At each left-hand time, ASOF finds the preceding or matching observation, NEAREST the closest one,
and INTERPOLATE an interpolated or exact value. [SPLICE](./splice/#single-key) also includes events
occurring only on the right and retains the original readings and times on both sides.

When factories reuse device numbers, include both factory and device in the key. INTERPOLATE JOIN
supports direct comparison of integer columns of different widths or signedness.
[Identify a device within its factory](./interpolate/#factory-device)

An ambiguous choice at a timestamp raises `ERR-02391`. Use `TIE ERROR` to detect it or specify a
unique, non-NULL order with `TIE FIRST BY` or `TIE LAST BY`. Add an ID if sequence numbers also tie.
[Resolve ties](../../troubleshooting/tie-conflict/#tie-policies)

## Combining a READ Input with a Stored Table

Designate READ's DATETIME column with `TIMESTAMP(column)` and put the device and session keys in
the ON.
For candidates at the same time, specify a TIE policy with a logical ordering key.
See [the exercise joining file observations with a stored table](../../dfq/analysis-load/#read-storage-join).

## Reference

The full definition of the writing order and argument restrictions is in
[the full BNF of time-series JOIN, TIMESTAMP, and TIE](../../reference/sql/syntax/time-series-join-syntax/).
