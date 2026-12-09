---
type: docs
title: '13.3.3 LINEAR and MAX GAP'
weight: 30
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/linear-gap/
---

{{< dbms_since "v8.9.0" >}}

LINEAR fills an empty bucket with the value on the straight line between the values on either
side.
`MAX GAP` is the limit on "how wide a span may still be interpolated".
Joining a long measurement outage with a straight line makes data that does not exist look as if
it does, so a span beyond this limit is left NULL rather than filled.

What `MAX GAP` is measured against matters.
It is **the whole gap between the real observed buckets on either side, not the distance from the
bucket being emitted to one of them**.
In example 3 the 3-second bucket is only 1 second from the observation at 2 seconds and is still
NULL.
That is because the whole gap of 3 seconds between 2 and 5 seconds exceeds `MAX GAP 2s`.

It must also be distinguished from [INTERPOLATE JOIN](../../joins/interpolate/).
LINEAR aggregates per bucket first and then interpolates **between buckets**, while INTERPOLATE
JOIN interpolates directly **between source row times**.

If an endpoint is missing or its value is NULL, no interpolation happens. Nor does it extrapolate
beyond the two ends (example 5).
A bucket that had a real observation whose value was NULL is not treated as an empty bucket and is
not overwritten (example 6).
This preserves the distinction between "nothing was measured" and "it was measured and the value
was NULL".
The NULL observation example uses the LOG table TS13_NULL, which permits NULL measurement values.

It interpolates numeric scalars and numeric ARRAYs, promoting integers and floating-point values
into the DOUBLE family.
DECIMAL uses a widened type that preserves its integer digits.

`MAX GAP` accepts `ns`, `us`, `ms`, `s`, `m`, `h`, `d`, `w`, and compound durations.
`mo` and `y`, whose lengths are not fixed, cannot be used (example 8).
A LINEAR series key is at most one, counting hidden GROUP keys.

In the examples below, A observed 20, 24, and 30 at 0, 2, and 5 seconds, and the output buckets
cover 0 to 5 seconds.

The full definition of the writing order and argument restrictions is in
[the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](../../../reference/sql/syntax/sample-fill-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Allowing a 3-second endpoint gap](#example-1) | Working |
| 2 | [The maximum gap boundary is inclusive](#example-2) | Working |
| 3 | [A span beyond the gap is NULL](#example-3) | Working |
| 4 | [Every inexact bucket exceeds the gap](#example-4) | Working |
| 5 | [No extrapolation beyond the two ends](#example-5) | Working |
| 6 | [A real NULL observation is not overwritten](#example-6) | Working |
| 7 | [A missing LINEAR duration](#example-7) | Error check |
| 8 | [Using a month as a fixed duration is rejected](#example-8) | Error check |

## 1. Allowing a 3-Second Endpoint Gap {#example-1}

`MAX GAP 4s` allows both gaps.
Between 0 and 2 seconds (a 2-second gap) 1 second = 22, and between 2 and 5 seconds (a 3-second
gap) 3 seconds = 26 and 4 seconds = 28, so all 6 rows are filled.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/linear-gap/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/01.json)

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


## 2. The Maximum Gap Boundary Is Inclusive {#example-2}

`MAX GAP 3s` is **exactly equal** to the 3-second gap between 2 and 5 seconds.
The boundary is inclusive, so the result matches example 1.
Use this example as the reference when checking whether a boundary value is inclusive.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/linear-gap/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 3s)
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


## 3. A Span beyond the Gap Is NULL {#example-3}

Reducing it to `MAX GAP 2s` makes 3 and 4 seconds NULL.
That is because the whole 3-second gap between 2 and 5 seconds exceeds the limit.

The 3-second bucket is only 1 second from the observation at 2 seconds and is still NULL.
This is the most important example for showing that `MAX GAP` is **the gap between two observed
buckets, not the distance to the emitted point**. The gap between 0 and 2 seconds (2 seconds), by
contrast, is allowed, so 1 second = 22 survives.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/linear-gap/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 2s)
) s ORDER BY NAME,B;
```

The result is **6 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |


## 4. Every Inexact Bucket Exceeds the Gap {#example-4}

`MAX GAP 1s` is exceeded by both gaps (2 and 3 seconds), so no interpolation happens at all.
Only the observed 0, 2, and 5 seconds have values and the rest are NULL.
Setting `MAX GAP` below the collection period makes FILL effectively the same as `FILL(NULL)`.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/linear-gap/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 1s)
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


## 5. No Extrapolation beyond the Two Ends {#example-5}

The output range is widened to run from -1 second to 6 seconds.
-1 second has no left endpoint and 6 seconds has no right endpoint, so both are NULL.
LINEAR fills only **between** two observations and does not extend the line outward.
It does not carry the trend past the last observation, so compute a forecast separately if you
need one.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/linear-gap/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729199000000000) TO FROM_TIMESTAMP(1798729207000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

The result is **8 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | -1 | NULL |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |
| A | 6 | NULL |


## 6. A Real NULL Observation Is Not Overwritten {#example-6}

At 0 seconds TS13_NULL has an observation, but its value is NULL.
That NULL is kept as it is and not overwritten by an interpolated value.
The 1-second bucket is NULL too, because the left endpoint's value is NULL and interpolation is
impossible.
It does not skip a NULL endpoint to look for a more distant observation as evidence.
3 and 4 seconds interpolate normally to 26 and 28 between 2 seconds (24) and 5 seconds (30).

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/linear-gap/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_NULL TIMESTAMP(TIME)
WHERE NAME='N'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

The result is **6 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| N | 0 | NULL |
| N | 1 | NULL |
| N | 2 | 24 |
| N | 3 | 26 |
| N | 4 | 28 |
| N | 5 | 30 |


## 7. A Missing LINEAR Duration {#example-7}

Leaving out `MAX GAP`, as in `FILL(LINEAR)`, is rejected.
That is because there is no default meaning "interpolate without limit".
No session setting substitutes for it either, so it must always be stated.
Making unlimited interpolation the default would quietly fill long outages.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/linear-gap/07.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR)
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2369 - Specify a duration in the FILL policy, for example FILL(LINEAR MAX GAP 2s).
```


## 8. Using a Month as a Fixed Duration Is Rejected {#example-8}

`MAX GAP` must be a fixed-length duration, so a month unit cannot be used.
Months differ in length, so the same `1mo` would range from 28 to 31 days.
Specify a fixed duration such as `30d`.
The two arguments differ in that the interval of SAMPLE BY accepts `mo` while `MAX GAP` does not.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/linear-gap/08.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/linear-gap/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 1mo)
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2370 - FILL(LINEAR MAX GAP) requires a positive fixed duration, such as 2s or 1m30s.
```
