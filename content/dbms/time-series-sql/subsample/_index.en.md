---
type: docs
title: '13.4 SUBSAMPLE: Reducing Source Observations'
weight: 40
toc: true
aliases:
  - /dbms-8.9/time-series-sql/subsample/
---

{{< dbms_since "v8.9.0" >}}

A single chart can plot at most as many points as the screen has horizontal pixels.
Sending hundreds of thousands of rows as they are only slows the network and the browser; the
picture is the same.
SUBSAMPLE reduces the output row count by **choosing which observations to keep**.

The difference from [SAMPLE BY](../sample/) matters.
SAMPLE BY **averages the values of a range into a new value**, while SUBSAMPLE **picks the
original observations as they are**.
The times and values in the result are therefore the ones stored in the table, with no
interpolated values mixed in.
SUBSAMPLE is the right choice for investigation that has to trace an outlier back to its source
row.

TS13_SUB from [the common exercise setup](../#exercise-setup) has 8 rows at 1-second intervals.

| ID / seconds elapsed | V |
| --- | --- |
| 0 | 0 |
| 1 | 4 |
| 2 | 2 |
| 3 | 7 |
| 4 | -1 |
| 5 | 5 |
| 6 | 1 |
| 7 | 3 |


| Section | What it keeps | Looks at the value |
|---|---|---|
| [13.4.1 LTTB](./lttb/) | Picks the points where the line bends most, preserving the shape of the curve | O |
| [13.4.2 MINMAX](./minmax/) | Keeps only the minimum and maximum per range, preserving the vertical extent | O |
| [13.4.3 M4](./m4/) | Keeps the first row, last row, minimum, and maximum of each range | O |
| [13.4.4 UNIFORM](./uniform/) | Picks row positions evenly regardless of value, keeping exactly the requested count | X |
| [13.4.5 CADENCE](./cadence/) | Thins at a fixed spacing, one row every n rows | X |
| [13.4.6 SDT](./sdt/) | Discards observations that can be recovered by a straight line within the tolerance | O |

## Which One to Choose

| Situation | Choice |
|---|---|
| The shape of the chart line must be preserved as much as possible | [LTTB](./lttb/) |
| The line must run to the end and the extremes must survive | [M4](./m4/) |
| Only the vertical extent of a vibration signal is needed | [MINMAX](./minmax/) |
| The returned row count must be exact | [UNIFORM](./uniform/) |
| Sampling the source at a fixed ratio | [CADENCE](./cadence/) |
| Long-term retention on a "same value within this error" basis | [SDT](./sdt/) |

The algorithms that look at the value exclude rows with NULL and NaN values from the candidates,
while UNIFORM and CADENCE, which do not, count rows regardless of value.


## Selection and Output Order

The clause form applies after WHERE, GROUP/SAMPLE/FILL, and the window computation, and before the
final ORDER BY or LIMIT.
After a SAMPLE, the reference time is the completed bucket time. Include the selected time column
directly in the SELECT.
To filter on the selection with an additional predicate, use [the window form](../sampling-advanced/).

## Reference

The full definition of the writing order and argument restrictions is in
[the full BNF of the SUBSAMPLE clause and the window form](../../reference/sql/syntax/subsample-syntax/).
