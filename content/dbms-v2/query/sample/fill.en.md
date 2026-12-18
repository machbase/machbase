---
type: dbms-v2
title: FILL · Handle empty intervals
weight: 20
toc: true
original: /dbms/time-series-sql/sample/fill/
description: Decide whether to display zero, leave a gap, or carry forward the last known state when a sensor goes silent.
---

| Situation | Option | Caution |
|---|---|---|
| No data collected | NULL | Distinguish missing data from a measured zero |
| Maintain the operating state | PREV | Set a limit on how long the value is valid |
| A continuous physical quantity | LINEAR | Restrict interpolation to plausible intervals |
| Analyze only rows with measurements | Omit empty buckets | Devices can have different row counts |

{{< dbms_since "v9.0.0" >}}

When a sensor pauses or the network drops, the buckets for that period have no observations. With SAMPLE BY alone such buckets **vanish from the result entirely**, so the chart line breaks or the very fact that data was missing becomes invisible. FILL decides what value to emit for a bucket with no observations. A bucket whose aggregate over real observations is NULL is distinguished from one that has no observations at all.

| Policy | Handling of an empty bucket |
|---|---|
| Omitted or NONE | The row is omitted |
| NULL | Emitted as NULL |
| A constant | A value checked against that aggregate's output type |
| PREV MAX AGE 2s | The previous value, if within 2 seconds of the originally observed bucket |
| LINEAR MAX GAP 3s | Linear interpolation, if the gap between the observed buckets on either side is within 3 seconds |

A single policy applies to all aggregate columns. If you specify several, match their order to the aggregate columns. For `AVG(VALUE), COUNT(*)` with `FILL(NULL,0)`, an empty interval has a NULL average and a count of 0. Leave timestamps and device names out of the policy count. Use `NONE` on its own.

### Six ways to display three missing readings {#six-ways-to-display-three-missing-readings}

Device A in `TS13_FILL` reported 20 at 0 seconds, 24 at 2 seconds, and 30 at 5 seconds. Display one-second intervals from 0 up to 6 seconds, excluding 6. Compare only the buckets **without readings**, at 1, 3, and 4 seconds.

| Policy | 1 second | 3 s | 4 s | Total rows |
|---|---:|---:|---:|---:|
| [NONE](#example-1) | No row | No row | No row | 3 |
| [NULL](#example-2) | NULL | NULL | NULL | 6 |
| [Constant 0](#example-3) | 0 | 0 | 0 | 6 |
| [PREV MAX AGE 2s](#example-4) | 20 | 24 | 24 | 6 |
| [PREV MAX AGE 1s](#example-5) | 20 | 24 | NULL | 6 |
| [LINEAR MAX GAP 4s](#example-6) | 22 | 26 | 28 | 6 |

`PREV` measures age from **the last bucket with a real reading**. Even after filling 3 seconds, the reference for 4 seconds is still 2 seconds. `LINEAR` checks **the full gap between the two observed buckets**. Both methods accept a value exactly at the limit.

`PREV` requires `MAX AGE` and `LINEAR` requires `MAX GAP`. Omitting the duration gives `ERR-02369`. A zero duration or a variable-length unit such as months or years gives `ERR-02370`.

The full definition of the writing order and argument restrictions is in [the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](/dbms-v2/sql/syntax/sample-fill-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Omitting the rows for empty buckets](#example-1) | Success |
| 2 | [Representing empty buckets as NULL](#example-2) | Success |
| 3 | [Representing them with the constant 0](#example-3) | Success |
| 4 | [Carrying a value up to 2 seconds from the original observation](#example-4) | Success |
| 5 | [A filled value does not refresh the validity period](#example-5) | Success |
| 6 | [Linear interpolation between bucket aggregates](#example-6) | Success |
| 7 | [A different policy per aggregate output](#example-7) | Success |
| 8 | [A missing PREV duration](#example-8) | Expected error |
| 9 | [A LINEAR maximum gap of 0](#example-9) | Expected error |

## 1. Omitting the Rows for Empty Buckets {#example-1}

`FILL(NONE)` is the same as omitting FILL, so only the observed 0, 2, and 5 seconds come out, as 3 rows. No rows are created for the 1-, 3-, and 4-second buckets, so from the result alone you cannot tell whether there was no measurement at those times or whether they fell outside the query range.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
) s ORDER BY NAME,B;
```

The result is **3 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. Representing Empty Buckets as NULL {#example-2}

`FILL(NULL)` creates rows for the empty buckets too and merely leaves the value NULL. All 6 rows come out. The result shows that there was no measurement at 1, 3, and 4 seconds, which makes this the safest choice for finding gaps. It completes the bucket set without inventing any values.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

The result is **6 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |


## 3. Representing Them with the Constant 0 {#example-3}

`FILL(0)` assigns zero to empty buckets. This suits a count or quantity where absence means zero. For temperature or pressure it makes a missing reading indistinguishable from a measured zero. In this example the average of the six displayed values is `74 ÷ 6`, while the three observations average `74 ÷ 3`. If all readings are negative, adding zeros can actually raise the average. The constant must fit the aggregate's output type.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
) s ORDER BY NAME,B;
```

The result is **6 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 0 |
| A | 2 | 24 |
| A | 3 | 0 |
| A | 4 | 0 |
| A | 5 | 30 |


## 4. Carrying a Value up to 2 Seconds from the Original Observation {#example-4}

`FILL(PREV MAX AGE 2s)` carries the preceding observed value forward for up to 2 seconds. 1 second inherits the 20 from 0 seconds, and 3 and 4 seconds inherit the 24 from 2 seconds. 4 seconds is exactly 2 seconds from the observed bucket at 2 seconds, but **the boundary is inclusive**, so it is filled. This suits a signal that holds its value until the next change, such as a valve state.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV MAX AGE 2s)
) s ORDER BY NAME,B;
```

The result is **6 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |
| A | 3 | 24 |
| A | 4 | 24 |
| A | 5 | 30 |


## 5. A Filled Value Does Not Refresh the Validity Period {#example-5}

Reducing the permitted age to 1 second makes 4 seconds NULL. 3 seconds takes the value from 2 seconds and is filled with 24, but **that filled value does not become a new reference point**. The age of 4 seconds is computed from the originally observed bucket at 2 seconds, not from 3 seconds, so it is 2 seconds and exceeds `MAX AGE 1s`. That is why PREV does not chain on indefinitely.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV MAX AGE 1s)
) s ORDER BY NAME,B;
```

The result is **6 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |
| A | 3 | 24 |
| A | 4 | NULL |
| A | 5 | 30 |


## 6. Linear Interpolation between Bucket Aggregates {#example-6}

`FILL(LINEAR MAX GAP 4s)` joins the observed buckets on either side with a straight line and computes the intermediate values. 1 second is 22, midway between 20 and 24, while 3 and 4 seconds are 26 and 28 on the line running from 24 to 30. The gap between 2 and 5 seconds is 3 seconds, within `MAX GAP 4s`, so interpolation was allowed. An interpolated value is not a measurement, so when you must distinguish it from a source observation, use [SOURCE and PROVENANCE](/dbms-v2/query/provenance/) alongside.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

The result is **6 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |


## 7. A Different Policy per Aggregate Output {#example-7}

Giving `FILL(NULL,0)` to `AVG(VALUE), COUNT(*)` matches the policies one by one against the aggregate outputs in order. An empty bucket's average becomes NULL and its count 0. Since there was no measurement the average is unknown, but saying the count is 0 is exactly right. When counting the policies, the time column and the series keys are not included.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/07.json)

```sql
SELECT CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V,N FROM (
 SELECT TIME AS B,AVG(VALUE) AS V,COUNT(*) AS N FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL,0)
) s ORDER BY B;
```

The result is **6 rows**.

| BUCKET | V | N |
| --- | --- | --- |
| 0 | 20 | 1 |
| 1 | NULL | 0 |
| 2 | 24 | 1 |
| 3 | NULL | 0 |
| 4 | NULL | 0 |
| 5 | 30 | 1 |


## 8. A Missing PREV Duration {#example-8}

PREV must always be given a `MAX AGE` duration. Without a duration there is no way to decide how long to hold the value, so it is rejected. There is no default that carries a value to the end without a duration.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV)
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2369 - Specify a duration in the FILL policy, for example FILL(PREV MAX AGE 2s).
```


## 9. A LINEAR Maximum Gap of 0 {#example-9}

`MAX GAP` must be greater than 0. A 0 would mean there is no span in which interpolation is allowed, so it is rejected. Specify a positive fixed duration such as `2s` or `1m30s`. Months and years have no fixed length and cannot be used.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/fill/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/fill/09.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 0s)
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2370 - FILL(LINEAR MAX GAP) requires a positive fixed duration, such as 2s or 1m30s.
```
