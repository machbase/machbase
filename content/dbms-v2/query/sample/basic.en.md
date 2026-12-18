---
type: dbms-v2
title: SAMPLE BY · Aggregate readings by interval
weight: 10
toc: true
original: /dbms/time-series-sql/sample/basic/
description: When converting an hour of readings into five-minute statistics, identify the interval each result represents.
---

The average of all readings in five minutes is a single statistic. Compare it with [selecting original observations](/dbms-v2/query/subsample/) and decide whether the display needs the latest reading, the maximum, or the average.

{{< dbms_since "v9.0.0" >}}

Group values by device and choose `AVG`, `MIN`, `MAX`, `SUM`, or `COUNT`. The start of an interval is inclusive and its end exclusive, so a reading on the end boundary goes into the next interval. Each result carries **the start time of the interval**.

In `TS13_FILL` from the [shared exercises](/dbms-v2/query/#exercise-setup), device A sent 20 at 0 seconds, 24 at 2 seconds, and 30 at 5 seconds. Here is how they group into two-second buckets in [example 3](#example-3).

| Aggregation interval | Reading time | Displayed time | Average |
|---|---|---|---:|
| 0 s to under 2 s | 0 s | 0 s | 20 |
| 2 s to under 4 s | 2 s | 2 s | 24 |
| 4 s to under 6 s | 5 s | 4 s | 30 |

The timestamp of the last row does not mean the sensor reported at 4 seconds. To preserve the actual times, see [Select original rows](/dbms-v2/query/subsample/). Include `NAME` as a non-aggregate key to separate devices that report in the same bucket.

## Interval {#interval}

Write a positive number immediately followed by one unit. The allowed units are `ns`, `us`, `ms`, `s`, `m`, `h`, `d`, `w`, `mo`, and `y`. For instance, `15m` means 15 minutes and `1mo` means one calendar month. The `SAMPLE BY` interval and [maximum FILL duration](/dbms-v2/query/sample/fill/) have different purposes and accept different units.

TAG uses BASETIME as its default time axis. For LOG and derived inputs, designate the DATETIME axis with `TIMESTAMP(TM)`. WHERE is applied before aggregation, and FILL after aggregation finishes.

The full definition of the writing order and argument restrictions is in [the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](/dbms-v2/sql/syntax/sample-fill-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Returning only the observed buckets of the common data](#example-1) | Success |
| 2 | [Counting observations with COUNT](#example-2) | Success |
| 3 | [Aggregation in 2-second buckets](#example-3) | Success |
| 4 | [Aggregating every observation into a 10-second bucket](#example-4) | Success |
| 5 | [The sum per bucket](#example-5) | Success |
| 6 | [Buckets kept separate per device](#example-6) | Success |
| 7 | [A 0 interval is rejected](#example-7) | Expected error |
| 8 | [A separated number and unit are rejected](#example-8) | Expected error |

## 1. Returning Only the Observed Buckets of the Common Data {#example-1}

At a 1-second interval, only the 0-, 2-, and 5-second buckets that have observations come out, as 3 rows. The 1-, 3-, and 4-second buckets have no observations, and since no FILL is specified no row is created for them at all. Each bucket holds just one observation, so the AVG equals the original observed value. To fill the empty ranges with 0 or the preceding value, use [FILL](/dbms-v2/query/sample/fill/).

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/basic/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/basic/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

The result is **3 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. Counting Observations with COUNT {#example-2}

Applying COUNT to the same 1-second buckets gives 1 for all three. That means each bucket received exactly one source observation. Looking at AVG or MAX alone does not tell you how many observations the average rests on, so query COUNT alongside when hunting for sparsely sampled ranges.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/basic/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/basic/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,COUNT(*) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

The result is **3 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 1 |
| A | 2 | 1 |
| A | 5 | 1 |


## 3. Aggregation in 2-Second Buckets {#example-3}

With a two-second interval the buckets are `[0,2)`, `[2,4)`, and `[4,6)`. The reading at 5 seconds falls into `[4,6)`, so BUCKET is **4**. This is the start of the interval. When using this value as a chart's x-axis, label it as the bucket start.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/basic/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/basic/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

The result is **3 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |


## 4. Aggregating Every Observation into a 10-Second Bucket {#example-4}

At a 10-second interval all 3 observations fall into the single `[0,10)` bucket, leaving 1 row. The value is (20 + 24 + 30) / 3 = 24.66666667. Widening the interval reduces the row count, but the variation inside the range is blended into the average and becomes invisible.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/basic/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/basic/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 10s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

The result is **1 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 24.66666667 |


## 5. The Sum per Bucket {#example-5}

SUM is applied to 2-second buckets, but the result is 20, 24, 30 — the same as the AVG in example 3. That is because each bucket holds one observation, so the sum and the average coincide. The difference between the two aggregates shows up only when a bucket holds several observations, so when choosing an aggregate function, first check the count per bucket with COUNT as in example 2.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/basic/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/basic/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,SUM(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

The result is **3 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |


## 6. Buckets Kept Separate per Device {#example-6}

NAME is a series key rather than something aggregated, so the buckets of A and B do not mix. A yields 3 rows at 0, 2, and 5 seconds and B yields 2 rows at 1 and 4 seconds, for 5 rows in all. Only the buckets that have observations are returned per series, so A has no 1-second row and B has no 0-second row. If every device must fill the same bucket set, use [FILL](/dbms-v2/query/sample/fill/) and [EXPECT KEYS](/dbms-v2/query/sampling-advanced/).

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/basic/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/basic/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

The result is **5 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |


## 7. A 0 Interval Is Rejected {#example-7}

The interval must be greater than 0. `0s` has no bucket width and cannot form a range, so it is rejected. The error message states the permitted units and an example of how to write one.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/basic/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/basic/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 0s
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2380 - SAMPLE BY requires a positive interval with one unit: ns, us, ms, s, m, h, d, w, mo, or y. Examples: 1ns, 1mo.
```


## 8. A Separated Number and Unit Are Rejected {#example-8}

The number and the unit must be written joined. Inserting a space, as in `1 s`, prevents it from being read as a single interval. Specify it as `1s`, `15m`, or `1mo`. The diagnostic is the same as in example 7.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/basic/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/basic/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1 s
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2380 - SAMPLE BY requires a positive interval with one unit: ns, us, ms, s, m, h, d, w, mo, or y. Examples: 1ns, 1mo.
```
