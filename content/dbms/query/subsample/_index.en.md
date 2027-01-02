---
type: dbms
title: SUBSAMPLE · Select rows to plot
weight: 40
toc: true
description: Choose which rows to keep when reducing the number of points in a chart. Check whether the input is raw measurements or aggregate results.
aliases:
  - /dbms/time-series-sql/subsample/
  - /dbms-9.0/time-series-sql/subsample/
---

{{< dbms_since "v9.0.0" >}}

**SUBSAMPLE** reduces the number of rows by selecting observations from a longer series.
Averaging can smooth out a brief vibration spike. When the original times and values matter,
choose a method that retains the points needed for the chart.

{{< dbms-lab "samples" "Compare LTTB, MINMAX, M4, UNIFORM, CADENCE, and SDT" >}}

Before reducing the points in a motor vibration chart, decide whether you must retain the peak or just show the overall trend. The dotted line shows all eight input rows. Solid dots mark selected rows. The maximum is 7 at ID 3, and the minimum is −1 at ID 4.

### Compare the same eight rows {#compare-the-same-eight-rows}

| Method and setting | Original IDs retained | What to look for |
|---|---|---|
| LTTB, target 4 | 0, 3, 4, 7 | For this input, both endpoints and the sharp bends remain |
| MINMAX, target 4 | 0, 3, 4, 5 | Keeps both extremes of each of two intervals and drops the last point, ID 7 |
| M4, target 4 | 0, 3, 4, 7 | Keeps the first, last, minimum, and maximum in one interval |
| UNIFORM, target 4 | 0, 2, 5, 7 | Evenly spread row positions miss both extremes here |
| CADENCE, stride 3 | 0, 3, 6, 7 | Keeps every third row and includes the last row |
| SDT, deviation 4 | 0, 3, 4, 7 | Uses deviation with no target row count |

`SUBSAMPLE` keeps the timestamps and values of the input rows it selects. If you first average the readings with [SAMPLE BY](/dbms/query/sample/), it selects **rows containing those averages**. To retain the actual peak value and its timestamp, sample the measurements before aggregation.

TS13_SUB from [the shared exercise setup](/dbms/query/#exercise-setup) has 8 rows at 1-second intervals.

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


| Section | What it keeps | Uses measured values? |
|---|---|---|
| [LTTB](/dbms/query/subsample/lttb/) | Picks the points where the line bends most, preserving the shape of the curve | Yes |
| [MINMAX](/dbms/query/subsample/minmax/) | Keeps only the minimum and maximum per range, preserving the vertical extent | Yes |
| [M4](/dbms/query/subsample/m4/) | Selects first, last, minimum and maximum candidates up to the requested limit | Yes |
| [UNIFORM](/dbms/query/subsample/uniform/) | Picks row positions evenly regardless of value, keeping exactly the requested count | No |
| [CADENCE](/dbms/query/subsample/cadence/) | Selects every nth row at a fixed stride | No |
| [SDT](/dbms/query/subsample/sdt/) | Compresses by slope tolerance. Linear reconstruction error is at most `2 × compdev` | Yes |

## Choose a method {#choose-a-method}

| Situation | Starting point |
|---|---|
| The shape of the chart line must be preserved as much as possible | [LTTB](/dbms/query/subsample/lttb/) |
| Consider endpoints and extremes per bucket | [M4](/dbms/query/subsample/m4/#target-cap) |
| Only the vertical extent of a vibration signal is needed | [MINMAX](/dbms/query/subsample/minmax/) |
| You have enough input rows and need a specific result count | [UNIFORM](/dbms/query/subsample/uniform/) |
| You need a fixed interval in rows | [CADENCE](/dbms/query/subsample/cadence/) |
| Set compression by maximum linear reconstruction error | [SDT](/dbms/query/subsample/sdt/#linear-error) |

LTTB, MINMAX, and M4 exclude rows with NULL timestamps or NULL, NaN, or infinite values. UNIFORM and CADENCE count positions regardless of value. [SDT by default](/dbms/query/subsample/sdt/#null-handling) retains invalid inputs as segment boundaries. Decide how the chart should show interruptions in collection.


## Selection and Output Order {#selection-and-output-order}

The clause form applies after WHERE, GROUP/SAMPLE/FILL, and the window computation, and before the final ORDER BY or LIMIT. After a SAMPLE, the reference time is the completed bucket time. Include the selected time column directly in the SELECT. To filter on the selection with an additional predicate, use [the window form](/dbms/query/sampling-advanced/).

## Reference {#reference}

For the clause order and argument restrictions, see [the full BNF of the SUBSAMPLE clause and the window form](/dbms/sql/syntax/subsample-syntax/).
