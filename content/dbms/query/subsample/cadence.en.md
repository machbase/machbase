---
type: dbms
title: CADENCE · Select at a fixed row interval
weight: 50
toc: true
description: Keep rows at a fixed stride, such as every third row. Irregular measurement times still produce irregular time intervals.
aliases:
  - /dbms/time-series-sql/subsample/cadence/
  - /dbms-9.0/time-series-sql/subsample/cadence/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "samples" "Points selected by CADENCE from eight rows" "cadence" >}}

The dotted line shows the input and the solid line connects the selected readings. The SQL below uses `TS13_SUB` from the [shared exercise files](/dbms/query/#exercise-setup).

Use `CADENCE(3)` to keep every third log row. **Row positions start at zero.** If the collection interval varies, the elapsed time across three rows can vary too. To specify an overall number of points, use [UNIFORM](/dbms/query/subsample/uniform/).

## How It Works {#how-it-works}

In `cadence(stride[, seed])`, `stride` sets the row interval and `seed` helps determine the starting position. Change the stride in the chart and compare the results for eight input rows.

| Row interval | IDs retained | What to check |
|---:|---|---|
| 2 | 0, 2, 4, 6, 7 | Includes the final ID 7 after ID 6 |
| 3 | 0, 3, 6, 7 | Even at a stride of three, the last two points can be adjacent |
| 4 | 0, 4, 7 | The last interval spans three rows |
| 8 | 0, 7 | A stride equal to the row count selects only the endpoints |

1. Keep the first row if there is any input. **If the stride exceeds the input row count, stop here.**
2. Otherwise, start at `stride + starting offset` and select every `stride` rows.
3. Append the last row if it was not already selected. Each selected row appears only once.

Omitting `seed` or setting it to 0 gives an offset of 0. For other integers, the offset depends on both the seed and the stride. The seed is therefore unsuitable as a direct skip count. The same ordered input and integer settings select the same rows. A literal `NULL` in SQL can change the starting position on each run. Binding NULL to the parameter causes an error.

## Arguments and Restrictions {#arguments-and-restrictions}

| Item | Content |
|---|---|
| `stride` | An integer from 1 to 2147483647. |
| `seed` | Integer used to choose positions. If omitted, selection after the first row begins at position `stride`. |
| What is counted | Rows are counted regardless of value, so rows with NULL and NaN values are candidates too. |
| Preserved | The DECIMAL, ARRAY, and string payload columns of a selected row are preserved as they are. |

The value-based methods [LTTB](/dbms/query/subsample/lttb/), [MINMAX](/dbms/query/subsample/minmax/), and [M4](/dbms/query/subsample/m4/) exclude rows with NULL timestamps or NULL, NaN, or infinite values. For clause order and restrictions, see the [full BNF for the SUBSAMPLE clause and window functions](/dbms/sql/syntax/subsample-syntax/).

In clause form, include the designated timestamp column directly in the SELECT list (example 5). TIME_NS shows the original timestamp independently of the display time zone.

![The source signal compared with the points CADENCE selects](/assets/dbms-9.0/time-series-sql/plots/cadence.svg)

The gray line shows the original signal. The colored dots mark the selected readings.

Review the [shared setup and cleanup steps](/dbms/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A stride of three and the final row](#example-1) | Success |
| 2 | [Seed 0 and a stride of two](#example-2) | Success |
| 3 | [A stride of one retains every row](#example-3) | Success |
| 4 | [Why stride cannot be zero](#example-4) | Expected error |
| 5 | [Missing timestamp column in SELECT](#example-5) | Expected error |
| 6 | [Shift the starting position with seed 1 and stride 3](#example-6) | Success |

## 1. A stride of three and the final row {#example-1}

Keep ID 0, then pick IDs 3 and 6, three rows apart. The next position, 9, is outside the input range from 0 through 7. The stride of 3 is smaller than the input count of 8, so CADENCE appends ID 7. The result ends with adjacent IDs 6 and 7.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/cadence/01.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/subsample/cadence/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3) ORDER BY TIME;
```

The query returns **4 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. Seed 0 and a stride of two {#example-2}

A `seed` of 0 is the same as omitting it. Every 2 rows IDs 0, 2, 4, and 6 are picked, and the last row ID 7 is added, giving 5 rows. Reducing stride increases the result row count.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/cadence/02.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/subsample/cadence/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(2,0) ORDER BY TIME;
```

The query returns **5 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. A stride of one retains every row {#example-3}

A `stride` of 1 picks every single row, so all 8 input rows remain. That is the same as not thinning at all, so the result is not reduced.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/cadence/03.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/subsample/cadence/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(1) ORDER BY TIME;
```

The query returns **8 rows**.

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


## 4. Why stride cannot be zero {#example-4}

`stride` must be 1 or more. 0 would mean no spacing and is rejected. The per-algorithm lower bounds are a `stride` of 1 for CADENCE, a `target` of 2 for LTTB, MINMAX, M4, and UNIFORM, and a finite tolerance of 0 or more for SDT.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/cadence/04.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/subsample/cadence/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(0);
```

This statement deliberately triggers the following diagnostic.

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. Missing timestamp column in SELECT {#example-5}

The query fails because the time column designated with `TIMESTAMP()` is absent from the SELECT list. That is because the result would not show which times were selected. Include `TIME` in the SELECT as in example 1.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/cadence/05.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/subsample/cadence/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3);
```

This statement deliberately triggers the following diagnostic.

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. Shift the starting position with seed 1 and stride 3 {#example-6}

With `stride=3` and `seed=1`, the offset is 1. After keeping ID 0, select the fifth row at position 4 (ID 4). The next position, 7, is already the last row. The result is three rows with IDs 0, 4, and 7. Compare this with example 1 to see how `seed` shifts the positions.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/cadence/06.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/subsample/cadence/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3,1) ORDER BY TIME;
```

The query returns **3 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |
