---
type: docs
title: '13.3 SAMPLE BY and FILL'
weight: 30
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/
---

{{< dbms_since "v8.9.0" >}}

Querying a year of values collected once a second returns tens of millions of rows.
SAMPLE BY groups the time axis into regular ranges and reduces it to things like "the average per
minute" or "the maximum per hour".

Two problems come with that.
A stretch where measurement stopped **drops out row and all**, so the result does not even show
that data was missing, and the aggregate changes depending on which time zone's midnight starts
"a day".
FILL addresses the first and ALIGN TO the second.

Check the aggregate result in 13.3.1 first, then adjust the missing-data policy, the input range,
and the bucket origin in turn.

| Section | Topic |
|---|---|
| [13.3.1 Aggregation per Time Range](./basic/) | Interval, aggregation, and series |
| [13.3.2 Comparing FILL Policies](./fill/) | Comparing previous value, linear, constant, and NULL |
| [13.3.3 LINEAR and MAX GAP](./linear-gap/) | The interpolation limit and real NULLs |
| [13.3.4 Input Range and Output Range](./bounds/) | The source WHERE and the output FROM/TO |
| [13.3.5 ALIGN TO and Time Zones](./alignment/) | Alignment, time zones, and DST |
| [13.3.6 Querying a Tag Set at a Specific Time](./tag-targets/) | Target times for a metadata tag set |


## Common Data and Processing Order

Run [the common exercise setup](../#exercise-setup). The observations in TS13_FILL are as follows.

| NAME | Seconds elapsed | VALUE |
|---|---|---|
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |

Read the result in this order: **input WHERE → per-series bucket aggregation → FILL → window
computation → final sort**.
That order matters because FILL cannot read back an observation that WHERE filtered out
([13.3.4](./bounds/)).
The durations for PREV and LINEAR are stated inside each FILL policy, and no separate feature
enablement setting is required.

## Reference

The full definition of the writing order and argument restrictions is in
[the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](../../reference/sql/syntax/sample-fill-syntax/).
