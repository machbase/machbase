---
type: docs
title: '13.3.2 Comparing FILL Policies'
weight: 20
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/fill/
---

{{< dbms_since "v8.9.0" >}}

When a sensor pauses or the network drops, the buckets for that period have no observations.
With SAMPLE BY alone such buckets **vanish from the result entirely**, so the chart line breaks or
the very fact that data was missing becomes invisible.
FILL decides what value to emit for a bucket with no observations. A bucket whose aggregate over
real observations is NULL is distinguished from one that has no observations at all.

| Policy | Handling of an empty bucket |
|---|---|
| Omitted or NONE | The row is omitted |
| NULL | Emitted as NULL |
| A constant | A value checked against that aggregate's output type |
| PREV MAX AGE 2s | The previous value, if within 2 seconds of the originally observed bucket |
| LINEAR MAX GAP 3s | Linear interpolation, if the gap between the observed buckets on either side is within 3 seconds |

A single policy applies to every aggregate output. Giving `FILL(NULL,0)` to
`AVG(VALUE), COUNT(*)` makes an empty bucket's average NULL and its count 0. The order of several
policies is the order of the public aggregate outputs, and the time and series keys are not
included in the count. Do not mix NONE with other policies.

PREV does not treat a filled bucket as a new observation. The maximum age is computed from the
originally observed bucket and the boundary is inclusive. A positive fixed duration must be given
as MAX AGE for PREV and as MAX GAP for LINEAR. A missing duration is ERR-02369, and an invalid
fixed duration such as 0, a month, or a year is ERR-02370.

Every example below uses the same input. A observed 20, 24, and 30 at 0, 2, and 5 seconds, and the
query range runs from 0 seconds to just before 6, so there are six buckets covering 0 to 5
seconds.
The buckets without observations are 1, 3, and 4 seconds; watch how these three change as the
policy changes.

The full definition of the writing order and argument restrictions is in
[the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](../../../reference/sql/syntax/sample-fill-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Omitting the rows for empty buckets](#example-1) | Working |
| 2 | [Representing empty buckets as NULL](#example-2) | Working |
| 3 | [Representing them with the constant 0](#example-3) | Working |
| 4 | [Carrying a value up to 2 seconds from the original observation](#example-4) | Working |
| 5 | [A filled value does not refresh the validity period](#example-5) | Working |
| 6 | [Linear interpolation between bucket aggregates](#example-6) | Working |
| 7 | [A different policy per aggregate output](#example-7) | Working |
| 8 | [A missing PREV duration](#example-8) | Error check |
| 9 | [A LINEAR maximum gap of 0](#example-9) | Error check |

## 1. Omitting the Rows for Empty Buckets {#example-1}

`FILL(NONE)` is the same as omitting FILL, so only the observed 0, 2, and 5 seconds come out, as 3
rows.
No rows are created for the 1-, 3-, and 4-second buckets, so from the result alone you cannot tell
whether there was no measurement at those times or whether they fell outside the query range.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/01.json)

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

`FILL(NULL)` creates rows for the empty buckets too and merely leaves the value NULL. All 6 rows
come out.
The result shows that there was no measurement at 1, 3, and 4 seconds, which makes this the safest
choice for finding gaps.
It completes the bucket set without inventing any values.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/02.json)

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

`FILL(0)` fills an empty bucket with 0.
That suits values where "none means 0", such as a count or a quantity of occurrences.
Used on an average of temperature or pressure, however, it becomes indistinguishable from a bucket
that genuinely measured 0, and it drags the range average below the true value. A constant is
checked against the aggregate output type.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/03.json)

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

`FILL(PREV MAX AGE 2s)` carries the preceding observed value forward for up to 2 seconds.
1 second inherits the 20 from 0 seconds, and 3 and 4 seconds inherit the 24 from 2 seconds.
4 seconds is exactly 2 seconds from the observed bucket at 2 seconds, but **the boundary is
inclusive**, so it is filled.
This suits a signal that holds its value until the next change, such as a valve state.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/04.json)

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

Reducing the permitted age to 1 second makes 4 seconds NULL.
3 seconds takes the value from 2 seconds and is filled with 24, but **that filled value does not
become a new reference point**.
The age of 4 seconds is computed from the originally observed bucket at 2 seconds, not from 3
seconds, so it is 2 seconds and exceeds `MAX AGE 1s`. That is why PREV does not chain on
indefinitely.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/05.json)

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

`FILL(LINEAR MAX GAP 4s)` joins the observed buckets on either side with a straight line and
computes the intermediate values.
1 second is 22, midway between 20 and 24, while 3 and 4 seconds are 26 and 28 on the line running
from 24 to 30.
The gap between 2 and 5 seconds is 3 seconds, within `MAX GAP 4s`, so interpolation was allowed.
An interpolated value is not a measurement, so when you must distinguish it from a source
observation, use [SOURCE and PROVENANCE](../../provenance/) alongside.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/06.json)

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

Giving `FILL(NULL,0)` to `AVG(VALUE), COUNT(*)` matches the policies one by one against the
aggregate outputs in order.
An empty bucket's average becomes NULL and its count 0. Since there was no measurement the average
is unknown, but saying the count is 0 is exactly right.
When counting the policies, the time column and the series keys are not included.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/07.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/07.json)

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

PREV must always be given a `MAX AGE` duration.
Without a duration there is no way to decide how long to hold the value, so it is rejected.
There is no default that carries a value to the end without a duration.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/08.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/08.json)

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

`MAX GAP` must be greater than 0. A 0 would mean there is no span in which interpolation is
allowed, so it is rejected.
Specify a positive fixed duration such as `2s` or `1m30s`. Months and years have no fixed length
and cannot be used.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/fill/09.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/fill/09.json)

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
