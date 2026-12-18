---
type: dbms-v2
title: MINMAX · Select interval minima and maxima
weight: 20
toc: true
original: /dbms/time-series-sql/subsample/minmax/
description: Find the low and high values in each interval. Each value retains its original timestamp.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "Points selected by MINMAX from eight rows" "minmax" >}}

The dotted line shows the input and the solid line connects the selected readings. The SQL below uses `TS13_SUB` from the [shared exercise files](/dbms-v2/query/#exercise-setup).

To spot brief spikes in vibration or current, select the **actual rows** at the minimum and maximum of each interval. The chart starts with a target of 4 and IDs 0, 3, 4, and 5. Set the target to 2 and check that only IDs 3 and 4 remain.

| Target rows | Interval | Selected IDs and values |
|---:|---|---|
| 2 | Entire input | 7 at ID 3 and −1 at ID 4 |
| 4 | First interval, IDs 0–3 | 0 at ID 0 and 7 at ID 3 |
| 4 | Second interval, IDs 4–7 | −1 at ID 4 and 5 at ID 5 |

MINMAX does not add endpoints separately. With a target of 4 the first row survives as an interval minimum. The last value, 3, is neither extreme, so it drops out. To include endpoints as candidates, consider [M4](/dbms-v2/query/subsample/m4/#target-cap). A small target can also drop the last candidate in M4.

Use `minmax(value, target)` to specify the value column and target count.

## How It Works {#how-it-works}

Keep all valid inputs if their count is at most `target`. Otherwise divide the full time span into **`target / 2` intervals** and select the rows with the minimum and maximum in each interval. Use the integer quotient, with a minimum of one interval. A row that supplies both extremes appears only once. An odd target or repeated values can therefore produce fewer rows than requested.

The ranges are divided by time rather than by row count, so when the collection interval is irregular the number of rows falling into each range differs.

## Arguments and Restrictions {#arguments-and-restrictions}

| Item | Content |
|---|---|
| `value` | The numeric expression whose magnitude is compared. A DECIMAL argument is not supported. |
| `target` | An integer from 2 to 2147483647. |
| Excluded | NULL times and NULL, NaN, and Inf values are excluded from the candidates. |
| Preserved | The DECIMAL, ARRAY, and string payload columns of a selected row are preserved as they are. |

[UNIFORM](/dbms-v2/query/subsample/uniform/) and [CADENCE](/dbms-v2/query/subsample/cadence/), which do not use the magnitude of the value, count rows regardless of value and therefore include NULL and NaN in the count. The full definition of the writing order and argument restrictions is in [the full BNF of the SUBSAMPLE clause and the window form](/dbms-v2/sql/syntax/subsample-syntax/).

When using the clause form, the designated time column must be included directly in the SELECT list (example 5). TIME_NS in the SQL below is a column added to check the source time, unaffected by the display time zone.

![The source signal compared with the points MINMAX selects](/assets/dbms-9.0/time-series-sql/plots/minmax.svg)

The grey line is the source and the coloured points are the selected observations.

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Minimum and maximum in two intervals](#example-1) | Success |
| 2 | [The highest and lowest over the whole range](#example-2) | Success |
| 3 | [Select from three intervals](#example-3) | Success |
| 4 | [An invalid algorithm argument](#example-4) | Expected error |
| 5 | [The clause form without emitting the selected time](#example-5) | Expected error |

## 1. Minimum and maximum in two intervals {#example-1}

A `target` of 4 means 2 ranges (4 / 2). Splitting the 7-second span in half puts IDs 0 to 3 in the first range and IDs 4 to 7 in the second. From the first range, the minimum ID 0 (V=0) and the maximum ID 3 (V=7) are selected, and from the second, the minimum ID 4 (V=-1) and the maximum ID 5 (V=5).

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/minmax/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/minmax/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4) ORDER BY TIME;
```

The result is **4 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |


## 2. The Highest and Lowest over the Whole Range {#example-2}

With a `target` of 2, there is one interval. Only the overall maximum at ID 3 (V=7) and minimum at ID 4 (V=−1) remain. The first and last observations, IDs 0 and 7, are absent. A line chart of this result covers only the time between 3 and 4 seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/minmax/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/minmax/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,2) ORDER BY TIME;
```

The result is **2 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |


## 3. Select from three intervals {#example-3}

A `target` of 6 means 3 ranges (6 / 2). One minimum and one maximum are picked per range, selecting IDs 0 and 1, IDs 3 and 4, and IDs 5 and 6, for 6 rows. Adding ranges follows the changes in value more closely, but the last ID 7 still drops out here.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/minmax/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/minmax/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,6) ORDER BY TIME;
```

The result is **6 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |


## 4. An Invalid Algorithm Argument {#example-4}

`target` must be 2 or more. 1 is rejected because it cannot hold both a minimum and a maximum. The per-algorithm lower bounds are a `target` of 2 for MINMAX, M4, and LTTB, while CADENCE's `stride` is 1, and SDT's tolerance is a finite value of 0 or more.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/minmax/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/minmax/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,1);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. The Clause Form without Emitting the Selected Time {#example-5}

It is rejected because the time column designated with `TIMESTAMP()` is absent from the SELECT list. That is because the result would not show which times were selected. Include `TIME` in the SELECT as in example 1.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/minmax/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/minmax/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
