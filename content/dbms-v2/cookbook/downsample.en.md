---
type: dbms-v2
toc: true
title: Reduce eight waveform samples to four points for a chart
weight: 110
description: Interval averages can hide short spikes and dips. Select a subset of the original readings to display.
nextstep: cookbook/power-peak
---

{{< dbms_since "v9.0.0" >}} Standard

## Inputs and prerequisites {#inputs-and-prerequisites}

Run the [shared time series setup](/assets/dbms-v2/en/9.0/time-series-sql/setup.sql) once in an empty practice database without `TS13_` tables. Review [the readings and reference time](/dbms-v2/query/#exercise-setup). All times in seconds below are relative to that reference time.

## Run the SQL {#run-the-sql}

[Download this query](/assets/dbms-v2/cookbook/downsample.sql)

```sql
SELECT id, time, v FROM TS13_SUB TIMESTAMP(time)
SUBSAMPLE lttb(v,4)
ORDER BY time;
```

## Reading the result {#reading-the-result}

| Selection order | Source ID | Reading |
|---:|---:|---:|
| 1 | 0 | 0 |
| 2 | 3 | 7 |
| 3 | 4 | −1 |
| 4 | 7 | 3 |

For this signal, LTTB keeps the endpoints and the changes at 3s and 4s. Different input values may produce a different selection.

{{< v2-lab "samples" "Change the number of samples" "lttb" >}}

## Apply this to your data {#apply-this-to-your-data}

Calculate statistics on the full input, not the subset sent to the chart. If you need the extremes per interval, compare the result with MINMAX.

[Sampling rules](/dbms-v2/query/subsample/)

After finishing all recipes that share this data, [remove the common time series tables](/assets/dbms-v2/en/9.0/time-series-sql/cleanup.sql).
