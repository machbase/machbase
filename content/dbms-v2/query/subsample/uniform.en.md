---
type: dbms-v2
title: UNIFORM · Spread a target number of points evenly
weight: 40
toc: true
original: /dbms/time-series-sql/subsample/uniform/
description: Sample evenly across all rows. A smaller target may miss a short anomaly.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "Points selected by UNIFORM from eight rows" "uniform" >}}

The dotted line shows the input and the solid line connects the selected readings. The SQL below uses `TS13_SUB` from the [shared exercise files](/dbms-v2/query/#exercise-setup).

UNIFORM never looks at the value and thins evenly using only **the ordinal position of the row**. Use it to skim the overall trend, or when you must receive a fixed count whatever the values are.

Because it ignores the value, the highest and lowest points can drop out entirely. In example 1 neither the highest ID 3 (V=7) nor the lowest ID 4 (V=-1) is selected. If the extremes matter, use [MINMAX](/dbms-v2/query/subsample/minmax/) or [M4](/dbms-v2/query/subsample/m4/).

Since it picks by row position, an irregular collection interval leaves the time intervals in the result uneven as well. To make the time intervals regular, aggregate with [SAMPLE BY](/dbms-v2/query/sample/).

Use `uniform(target)` to specify the number of points to keep.

## How It Works {#how-it-works}

Set the chart target to 4. UNIFORM divides the span from the first position, 0, to the last, 7, into three equal intervals and rounds each position to the nearest integer.

| Step | Calculated position | Selected ID | Value |
|---|---:|---:|---:|
| First point | 0 | 0 | 0 |
| Second | 7 ÷ 3 | 2 | 2 |
| Third | 14 ÷ 3 | 5 | 5 |
| Last point | 7 | 7 | 3 |

IDs in this exercise are consecutive from zero, so positions and IDs coincide. If real-world IDs have gaps, selection still uses the positions in the ordered input. With at most `target` input rows, every row is returned ([example 3](#example-3)).

## Arguments and Restrictions {#arguments-and-restrictions}

| Item | Content |
|---|---|
| `target` | An integer from 2 to 2147483647. It takes no `value` argument. |
| What is counted | Rows are counted regardless of value, so rows with NULL and NaN values are candidates too. |
| Preserved | The DECIMAL, ARRAY, and string payload columns of a selected row are preserved as they are. |

The value-based methods [LTTB](/dbms-v2/query/subsample/lttb/), [MINMAX](/dbms-v2/query/subsample/minmax/), and [M4](/dbms-v2/query/subsample/m4/) exclude rows with NULL timestamps or NULL, NaN, or infinite values. For clause order and restrictions, see the [full BNF for the SUBSAMPLE clause and window functions](/dbms-v2/sql/syntax/subsample-syntax/).

When using the clause form, the designated time column must be included directly in the SELECT list (example 5). TIME_NS in the SQL below is a column added to check the source time, unaffected by the display time zone.

![The source signal compared with the points UNIFORM selects](/assets/dbms-9.0/time-series-sql/plots/uniform.svg)

The grey line is the source and the coloured points are the selected observations.

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Four evenly spaced rows from the shared data](#example-1) | Success |
| 2 | [Including both ends](#example-2) | Success |
| 3 | [Fewer input rows than requested](#example-3) | Success |
| 4 | [An invalid algorithm argument](#example-4) | Expected error |
| 5 | [The clause form without emitting the selected time](#example-5) | Expected error |

## 1. Four evenly spaced rows from the shared data {#example-1}

Picking 4 rows out of 8 adds the middle positions ID 2 and ID 5 to the two ends, ID 0 and ID 7. Because the value is ignored, the highest point ID 3 (V=7) and the lowest ID 4 (V=-1) are not selected. On the same data, [M4 example 1](/dbms-v2/query/subsample/m4/#example-1) picks IDs 0, 3, 4, and 7. Comparing the two results shows the difference between "picking by position" and "picking by shape".

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/uniform/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/uniform/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(4) ORDER BY TIME;
```

The result is **4 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. Including Both Ends {#example-2}

A `target` of 2 keeps only the first and last rows. UNIFORM always includes both ends, so it can be used to check the start and end times of a query range. Everything that changes between the two points is lost, however.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/uniform/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/uniform/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(2) ORDER BY TIME;
```

The result is **2 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. Fewer input rows than requested {#example-3}

A `target` of 12 is larger than the 8 input rows, so there is nothing to thin and all 8 rows come out as they are. If the point is to reduce the row count, `target` must be set below the actual data volume. Using a fixed value such as the screen's horizontal pixel count has no effect at all on ranges with little data.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/uniform/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/uniform/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(12) ORDER BY TIME;
```

The result is **8 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 4. An Invalid Algorithm Argument {#example-4}

`target` must be 2 or more. 1 is rejected because it cannot hold the two end rows. The per-algorithm lower bounds are a `target` of 2 for UNIFORM, LTTB, MINMAX, and M4, while CADENCE's `stride` is 1, and SDT's tolerance is a finite value of 0 or more.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/uniform/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/uniform/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(1);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. The Clause Form without Emitting the Selected Time {#example-5}

It is rejected because the time column designated with `TIMESTAMP()` is absent from the SELECT list. That is because the result would not show which times were selected. Include `TIME` in the SELECT as in example 1.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/uniform/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/uniform/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(4);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
