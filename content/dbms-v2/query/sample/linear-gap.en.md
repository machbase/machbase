---
type: dbms-v2
title: LINEAR · Limit the gap for interpolation
weight: 30
toc: true
original: /dbms/time-series-sql/sample/linear-gap/
description: Estimate short gaps in a continuous signal without drawing long lines across sensor outages.
---

{{< dbms_since "v9.0.0" >}}

Suppose device A's one-second aggregates are 20 at 0 seconds, 24 at 2 seconds, and 30 at 5 seconds. What belongs at 1, 3, and 4 seconds? `LINEAR` draws a line **between two buckets that contain observations**. Set `MAX GAP` to limit the distance between those endpoints and leave long outages unfilled.

| Empty interval | Buckets used in the calculation | Interval | 2-second limit | Limit of 3 seconds or more |
|---|---|---:|---:|---:|
| 1 second | 0 s, 2 s | 2 s | 22 | 22 |
| 3 s | 2 s, 5 s | 3 s | NULL | 26 |
| 4 s | 2 s, 5 s | 3 s | NULL | 28 |

The 3-second bucket is just one second from the preceding observation, but its endpoints are three seconds apart. `MAX GAP 2s` therefore leaves it empty. With a limit of exactly three seconds, it shows `24 + (30 − 24) × (3 − 2) ÷ (5 − 2) = 26`.

If a bucket has several readings, `LINEAR` uses the aggregate result. To interpolate from **the original readings** around an alarm time, use [INTERPOLATE JOIN](/dbms-v2/query/joins/interpolate/).

If an endpoint is missing or its value is NULL, no interpolation happens. Nor does it extrapolate beyond the two ends (example 5). A bucket that had a real observation whose value was NULL is not treated as an empty bucket and is not overwritten (example 6). This preserves the distinction between "nothing was measured" and "it was measured and the value was NULL". The NULL observation example uses the LOG table TS13_NULL, which permits NULL measurement values.

You can interpolate numeric values and numeric arrays. Integers and floating-point values convert to DOUBLE precision. DECIMAL retains its integer digits and extends its fractional precision.

`MAX GAP` accepts `ns`, `us`, `ms`, `s`, `m`, `h`, `d`, `w`, and compound durations. `mo` and `y`, whose lengths are not fixed, cannot be used (example 8). A LINEAR series key is at most one, counting hidden GROUP keys.

In the examples below, A observed 20, 24, and 30 at 0, 2, and 5 seconds, and the output buckets cover 0 to 5 seconds.

The full definition of the writing order and argument restrictions is in [the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](/dbms-v2/sql/syntax/sample-fill-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Allowing a 3-second endpoint gap](#example-1) | Success |
| 2 | [The maximum gap boundary is inclusive](#example-2) | Success |
| 3 | [A span beyond the gap is NULL](#example-3) | Success |
| 4 | [Every inexact bucket exceeds the gap](#example-4) | Success |
| 5 | [No extrapolation beyond the two ends](#example-5) | Success |
| 6 | [A real NULL observation is not overwritten](#example-6) | Success |
| 7 | [A missing LINEAR duration](#example-7) | Expected error |
| 8 | [Using a month as a fixed duration is rejected](#example-8) | Expected error |

## 1. Allowing a 3-Second Endpoint Gap {#example-1}

`MAX GAP 4s` allows both gaps. Between 0 and 2 seconds (a 2-second gap) 1 second = 22, and between 2 and 5 seconds (a 3-second gap) 3 seconds = 26 and 4 seconds = 28, so all 6 rows are filled.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/linear-gap/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/linear-gap/01.json)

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

`MAX GAP 3s` is **exactly equal** to the 3-second gap between 2 and 5 seconds. The boundary is inclusive, so the result matches example 1. Use this example as the reference when checking whether a boundary value is inclusive.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/linear-gap/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/linear-gap/02.json)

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

Reducing it to `MAX GAP 2s` makes 3 and 4 seconds NULL. That is because the whole 3-second gap between 2 and 5 seconds exceeds the limit.

The 3-second bucket is only 1 second from the observation at 2 seconds and is still NULL. This is the most important example for showing that `MAX GAP` is **the gap between two observed buckets, not the distance to the emitted point**. The gap between 0 and 2 seconds (2 seconds), by contrast, is allowed, so 1 second = 22 survives.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/linear-gap/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/linear-gap/03.json)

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

The gaps between observed buckets are 2 and 3 seconds. Both exceed `MAX GAP 1s`, so no rows are interpolated. Only 0, 2, and 5 seconds retain values. All other buckets are NULL. A `MAX GAP` shorter than the collection period can yield the same output as `FILL(NULL)`.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/linear-gap/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/linear-gap/04.json)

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

The output range is widened to run from -1 second to 6 seconds. -1 second has no left endpoint and 6 seconds has no right endpoint, so both are NULL. LINEAR fills only **between** two observations and does not extend the line outward. It does not carry the trend past the last observation, so compute a forecast separately if you need one.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/linear-gap/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/linear-gap/05.json)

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

At 0 seconds TS13_NULL has an observation, but its value is NULL. That NULL is kept as it is and not overwritten by an interpolated value. The 1-second bucket is NULL too, because the left endpoint's value is NULL and interpolation is impossible. It does not skip a NULL endpoint to look for a more distant observation as evidence. 3 and 4 seconds interpolate normally to 26 and 28 between 2 seconds (24) and 5 seconds (30).

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/linear-gap/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/linear-gap/06.json)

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

Leaving out `MAX GAP`, as in `FILL(LINEAR)`, is rejected. That is because there is no default meaning "interpolate without limit". No session setting substitutes for it either, so it must always be stated. Making unlimited interpolation the default would quietly fill long outages.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/linear-gap/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/linear-gap/07.json)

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

`MAX GAP` must be a fixed-length duration, so a month unit cannot be used. Months differ in length, so the same `1mo` would range from 28 to 31 days. Specify a fixed duration such as `30d`. The two arguments differ in that the interval of SAMPLE BY accepts `mo` while `MAX GAP` does not.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/linear-gap/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/linear-gap/08.json)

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
