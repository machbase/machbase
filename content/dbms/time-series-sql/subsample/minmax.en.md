---
type: docs
title: '13.4.2 MINMAX: Preserving Extremes per Range'
weight: 20
toc: true
aliases:
  - /dbms-8.9/time-series-sql/subsample/minmax/
---

{{< dbms_since "v8.9.0" >}}

In a signal that swings quickly, such as vibration or current, averaging erases the peaks.
MINMAX keeps only two rows per time range — **the minimum row and the maximum row** — preserving
the signal's vertical extent.

Unlike [M4](../m4/), it does not keep the first and last rows of a range.
So two rows per range suffice, but the last observation can drop out of the result (example 2).
If the line must run all the way to the end, use M4.

The syntax arguments are `minmax(value, target)`. The clause form must include the designated time
column directly in the SELECT. TIME_NS in the SQL below is there to check the source time,
unaffected by the display time zone.

## How It Works

`minmax(value, target)` divides the whole time range into **`target / 2` ranges**, then picks the
minimum row and the maximum row in each. Only the quotient is used, and 0 is treated as one range.
When one row is both the minimum and the maximum, it is kept once.

The ranges are divided by time rather than by row count, so when the collection interval is
irregular the number of rows falling into each range differs.

## Arguments and Restrictions

| Item | Content |
|---|---|
| `value` | The numeric expression whose magnitude is compared. A DECIMAL argument is not supported. |
| `target` | An integer from 2 to 2147483647. |
| Excluded | NULL times and NULL, NaN, and Inf values are excluded from the candidates. |
| Preserved | The DECIMAL, ARRAY, and string payload columns of a selected row are preserved as they are. |

[UNIFORM](../uniform/) and [CADENCE](../cadence/), which do not use the magnitude of the value,
count rows regardless of value and therefore include NULL and NaN in the count.
The full definition of the writing order and argument restrictions is in
[the full BNF of the SUBSAMPLE clause and the window form](../../../reference/sql/syntax/subsample-syntax/).

When using the clause form, the designated time column must be included directly in the SELECT list (example 5).
TIME_NS in the SQL below is a column added to check the source time, unaffected by the display time zone.

![The source signal compared with the points MINMAX selects](/assets/dbms-8.9/time-series-sql/plots/minmax.svg)

The grey line is the source and the coloured points are the selected observations.

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [The minimum and maximum of two ranges](#example-1) | Working |
| 2 | [The highest and lowest over the whole range](#example-2) | Working |
| 3 | [Selecting across three ranges](#example-3) | Working |
| 4 | [An invalid algorithm argument](#example-4) | Error check |
| 5 | [The clause form without emitting the selected time](#example-5) | Error check |

## 1. The Minimum and Maximum of Two Ranges {#example-1}

A `target` of 4 means 2 ranges (4 / 2). Splitting the 7-second span in half puts IDs 0 to 3 in the
first range and IDs 4 to 7 in the second.
From the first range, the minimum ID 0 (V=0) and the maximum ID 3 (V=7) are selected, and from the
second, the minimum ID 4 (V=-1) and the maximum ID 5 (V=5).

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/minmax/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/01.json)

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

A `target` of 2 means one range, so only the overall maximum ID 3 (V=7) and minimum ID 4 (V=-1)
remain.
Note that the first observation ID 0 and the last observation ID 7 are absent from the result.
MINMAX does not preserve the two ends, so drawing a line from this result leaves only the stretch
between 3 and 4 seconds and does not reveal the whole span.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/minmax/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,2) ORDER BY TIME;
```

The result is **2 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |


## 3. Selecting across Three Ranges {#example-3}

A `target` of 6 means 3 ranges (6 / 2).
One minimum and one maximum are picked per range, selecting IDs 0 and 1, IDs 3 and 4, and IDs 5
and 6, for 6 rows.
Adding ranges follows the changes in value more closely, but the last ID 7 still drops out here.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/minmax/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/03.json)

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

`target` must be 2 or more. 1 is rejected because it cannot hold both a minimum and a maximum.
The per-algorithm lower bounds are a `target` of 2 for MINMAX, M4, and LTTB, while
CADENCE's `stride` is 1, and SDT's tolerance is a finite value of 0 or more.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/minmax/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,1);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. The Clause Form without Emitting the Selected Time {#example-5}

It is rejected because the time column designated with `TIMESTAMP()` is absent from the SELECT list.
That is because the result would not show which times were selected.
Include `TIME` in the SELECT as in example 1.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/minmax/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/minmax/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
