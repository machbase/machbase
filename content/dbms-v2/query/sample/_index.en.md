---
type: dbms-v2
title: SAMPLE BY and FILL
weight: 30
toc: true
original: /dbms/time-series-sql/sample/
description: Group observations into time intervals, calculate counts and averages, and decide what to display for empty intervals.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "buckets" "Group the same 18 observations at different intervals" >}}

The chart groups 18 readings from `TS13_MOTOR` by time interval. Each interval is a **bucket**. For a five-second interval the first bucket covers 0 seconds up to but excluding 5 seconds. It contains 0 at 0 seconds and 16 at 4 seconds, for an average of 8.

| Chart interval | Buckets with readings | Reading times in the first bucket | First bucket average |
|---|---:|---|---:|
| 1 second | 18 | 0 s | 0 |
| 2 s | 18 | 0 s | 0 |
| 5 s | 11 | 0 s, 4 s | 8 |
| 10 s | 6 | 0 s, 4 s, 8 s | About 26.67 |

`SAMPLE BY` calculates statistics for each interval with observations. Use [FILL](/dbms-v2/query/sample/fill/) to show empty intervals and [ALIGN TO](/dbms-v2/query/sample/alignment/) to specify where intervals begin. To retain a subset of the actual measurements for plotting, see [SUBSAMPLE](/dbms-v2/query/subsample/).

| Section | Topic |
|---|---|
| [Aggregate by time interval](/dbms-v2/query/sample/basic/) | Interval, aggregation, and series |
| [Compare FILL policies](/dbms-v2/query/sample/fill/) | Comparing previous value, linear, constant, and NULL |
| [LINEAR and MAX GAP](/dbms-v2/query/sample/linear-gap/) | The interpolation limit and real NULLs |
| [Input and output ranges](/dbms-v2/query/sample/bounds/) | The source WHERE and the output FROM/TO |
| [ALIGN TO and time zones](/dbms-v2/query/sample/alignment/) | Alignment, time zones, and DST |
| [Look up a set of tags at a given time](/dbms-v2/query/sample/tag-targets/) | Target times for a metadata tag set |


## Common Data and Processing Order {#common-data-and-processing-order}

The [shared setup](/dbms-v2/query/#exercise-setup) creates both tables. The chart uses the 18 motor readings. The [basic aggregation](/dbms-v2/query/sample/basic/) and gap-filling examples below use the five rows in `TS13_FILL` so you can check the arithmetic by hand.

| NAME | Seconds elapsed | VALUE |
|---|---|---|
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |

{{< v2-path "How to read aggregate results" "Filter input with WHERE" "Group by device and bucket" "Handle gaps with FILL" "Calculate window values" "Sort the output" >}}

`FILL` cannot use observations already removed by `WHERE`. Set [input and output ranges](/dbms-v2/query/sample/bounds/#example-3) separately. Specify the duration within each PREV or LINEAR policy. No separate configuration switch is required.

## Reference {#reference}

The full definition of the writing order and argument restrictions is in [the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](/dbms-v2/sql/syntax/sample-fill-syntax/).
