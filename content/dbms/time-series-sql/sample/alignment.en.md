---
type: docs
title: '13.3.5 ALIGN TO and Time Zones'
weight: 50
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/alignment/
---

{{< dbms_since "v8.9.0" >}}

To produce a "daily aggregate" you must first decide **when a day begins**.
Midnight in Seoul and midnight in Bangkok are not the same moment, so even on the same data the
aggregate changes depending on which midnight you use.
`ALIGN TO` sets this bucket origin.

The default `CALENDAR` uses **the session's UTC offset**.
The result can therefore change with the settings of the connecting client.
To get the same boundaries regardless of the execution environment, **state** the zone explicitly,
as in `ALIGN TO CALENDAR TIME ZONE 'UTC'`.
For batch aggregates and reports, stating it is always the safer choice.

`TIME ZONE` changes **only the bucket boundaries**.
It does not change how a date string in WHERE is parsed, nor the display time zone of a DATETIME in
the result.
All three are separate settings, so do not confuse them.

Midnight in Seoul is 15:00 the previous day in UTC, and midnight in Bangkok is 17:00 the previous
day.
So a **daily** aggregate differs by zone.
The offsets of the two zones differ by a whole number of hours, however, so the boundaries of a
**one-hour** bucket can coincide.
The smaller the interval, the less the time zone matters.

There are three alignment modes.

| Setting | Bucket origin |
|---|---|
| `ALIGN TO CALENDAR TIME ZONE 'zone'` | That zone's calendar boundary (midnight, the top of the hour, and so on) |
| `... WITH OFFSET '00:30'` | Shifts the calendar boundary by 30 minutes |
| `ALIGN TO FIRST OBSERVATION` | The minimum observation time **per series** |

With `FIRST OBSERVATION` the origin differs per series, so the bucket times fall out of step
between series (example 6).
To compare several machines side by side on the same time axis, use `CALENDAR`.
The basis is the minimum observation time after passing WHERE, not the physical insertion order.
An explicit `FROM`/`TO` cannot be used with this alignment.

Stating `FROM` under `CALENDAR` makes that time **both the output start and the bucket origin**
(example 7).
Use it when you need an origin other than the calendar boundary.

A day in a local calendar is not always 24 hours.
On a day when daylight saving time changes it is 23 or 25 hours (examples 8 and 9).
The `1d` of `MAX AGE` and `MAX GAP` is a fixed 24 hours, so it must be distinguished from a local
calendar day.

For `TIME ZONE`, use an IANA zone name included with the product.
The examples use `Asia/Seoul`, `Asia/Bangkok`, `Europe/Berlin`, and `UTC`.
A numeric offset such as `'+09:00'` is not a zone name and cannot be used (example 10).
That is because a numeric offset carries no DST information and cannot determine calendar
boundaries.
To shift the boundary slightly, use `WITH OFFSET`.

The one-day bucket examples below emit the result in absolute nanoseconds.
The differences between the values show where each zone's midnight boundary falls.

The full definition of the writing order and argument restrictions is in
[the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](../../../reference/sql/syntax/sample-fill-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Based on UTC midnight](#example-1) | Working |
| 2 | [Based on Seoul midnight](#example-2) | Working |
| 3 | [Based on Bangkok midnight](#example-3) | Working |
| 4 | [Shifting the midnight boundary 30 minutes with OFFSET](#example-4) | Working |
| 5 | [Shared 2-second buckets on a calendar boundary](#example-5) | Working |
| 6 | [2-second buckets from each series' first observation](#example-6) | Working |
| 7 | [Setting a 2-second axis with a 1-second origin via FROM](#example-7) | Working |
| 8 | [A 23-hour calendar day at a DST transition](#example-8) | Working |
| 9 | [A 25-hour calendar day at a DST transition](#example-9) | Working |
| 10 | [A numeric offset is not a TIME ZONE name](#example-10) | Error check |
| 11 | [An invalid time format for OFFSET](#example-11) | Error check |

## 1. Based on UTC Midnight {#example-1}

Building one-day buckets with `TIME ZONE 'UTC'` puts the boundaries at UTC midnight.
The reference time of the exercise data is 2027-01-01 00:00 +09:00, which is 2026-12-31 15:00 in
UTC, so the bucket start is 2026-12-31 00:00 UTC, or `1798675200000000000`.
All 18 observations fall into this one day. Compare this value with the examples below.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/01.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY BUCKET;
```

The result is **1 rows**.

| BUCKET_NS | N |
| --- | --- |
| 1798675200000000000 | 18 |


## 2. Based on Seoul Midnight {#example-2}

Switching to `Asia/Seoul` makes the bucket start `1798729200000000000`.
That is 15 hours later than example 1 and exactly equal to the reference time.
The data is unchanged, but the start of the day has moved.
This is why a "daily aggregate" over the same data gives a different answer in each zone.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/02.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul'
) s ORDER BY BUCKET;
```

The result is **1 rows**.

| BUCKET_NS | N |
| --- | --- |
| 1798729200000000000 | 18 |


## 3. Based on Bangkok Midnight {#example-3}

The midnight boundary of `Asia/Bangkok` (UTC+7) is `1798650000000000000`.
Midnight arrives 2 hours later than in Seoul, so the day containing the reference time starts 22
hours earlier than it does on the Seoul basis.
Agree with your stakeholders up front on which zone defines "a day" in a report.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/03.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Bangkok'
) s ORDER BY BUCKET;
```

The result is **1 rows**.

| BUCKET_NS | N |
| --- | --- |
| 1798650000000000000 | 18 |


## 4. Shifting the Midnight Boundary 30 Minutes with OFFSET {#example-4}

`WITH OFFSET '00:30'` moves the Seoul midnight boundary 30 minutes later.
The day boundary becomes 00:30, and the reference time of 00:00 falls into **the bucket that
started at 00:30 the previous day**.
So the bucket start is `1798644600000000000`, 23 hours 30 minutes earlier than in example 2.
Use it when a business day differs from midnight, as in a plant whose shift starts at 00:30.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/04.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR WHERE NAME='edu27_main'
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul' WITH OFFSET '00:30'
) s ORDER BY BUCKET;
```

The result is **1 rows**.

| BUCKET_NS | N |
| --- | --- |
| 1798644600000000000 | 18 |


## 5. Shared 2-Second Buckets on a Calendar Boundary {#example-5}

A and B are aggregated together into 2-second buckets.
With `CALENDAR` alignment the two series share **the same boundaries** (0, 2, and 4 seconds).
A gives 20, 24, and 30 at 0, 2, and 4 seconds, and B gives 10 and 16 at 0 and 4 seconds.
The bucket times match, so the values of the two machines can be placed in the same row and
compared.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

The result is **5 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |
| B | 0 | 10 |
| B | 4 | 16 |


## 6. 2-Second Buckets from Each Series' First Observation {#example-6}

Switching to `ALIGN TO FIRST OBSERVATION` changes the result.
A's first observation is at 0 seconds, so its buckets are 0, 2, and 4 seconds as in example 5, but
B's first observation is at 1 second, so B's buckets become **1 and 3 seconds**.

When the origin differs per series the bucket times fall out of step and cannot be compared side by
side.
Use `CALENDAR` when viewing several machines together, and `FIRST OBSERVATION` when you want to
count intervals from one machine's start of operation.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 2s   ALIGN TO FIRST OBSERVATION
) s ORDER BY NAME,B;
```

The result is **5 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |
| B | 1 | 10 |
| B | 3 | 16 |


## 7. Setting a 2-Second Axis with a 1-Second Origin via FROM {#example-7}

Setting `FROM` to 1 second makes the bucket origin 1 second, giving `[1,3)`, `[3,5)`, and `[5,7)`.
The `[1,3)` bucket receives the 2-second observation and gives 24, `[3,5)` is empty and NULL, and
`[5,7)` gives 30 from the 5-second observation.
The 0-second observation is earlier than the origin and does not appear in the output.
When you need an origin other than the calendar boundary, set the axis directly with `FROM` like
this.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/07.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729207000000000) FILL(NULL) ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

The result is **3 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | 24 |
| A | 3 | NULL |
| A | 5 | 30 |


## 8. A 23-Hour Calendar Day at a DST Transition {#example-8}

This is the spring daylight saving transition in `Europe/Berlin`.
Computing the difference between the bucket start values, the first day is 86400 seconds
(24 hours) while the next is 82800 seconds, that is **23 hours**.
The clock moves forward an hour that day, which shortens it.
A daily aggregate that assumes a denominator of 24 hours gets this date wrong.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/08.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/08.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_CAL TIMESTAMP(TIME)
 WHERE TIME>=FROM_TIMESTAMP(1711670400000000000) AND TIME<FROM_TIMESTAMP(1712016000000000000)
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Europe/Berlin'
) s ORDER BY BUCKET;
```

The result is **3 rows**.

| BUCKET_NS | N |
| --- | --- |
| 1711753200000000000 | 1 |
| 1711839600000000000 | 1 |
| 1711922400000000000 | 1 |


## 9. A 25-Hour Calendar Day at a DST Transition {#example-9}

At the autumn transition, conversely, a day of 90000 seconds, that is **25 hours**, appears.
That is because the clock moves back an hour and the same wall-clock time passes twice.
Use `ALIGN TO CALENDAR` when you need a calendar-based aggregate, and choose another approach using
a fixed duration when you need exactly 24-hour units.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/09.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/09.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_CAL TIMESTAMP(TIME)
 WHERE TIME>=FROM_TIMESTAMP(1729814400000000000) AND TIME<FROM_TIMESTAMP(1730160000000000000)
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Europe/Berlin'
) s ORDER BY BUCKET;
```

The result is **3 rows**.

| BUCKET_NS | N |
| --- | --- |
| 1729893600000000000 | 1 |
| 1729980000000000000 | 1 |
| 1730070000000000000 | 1 |


## 10. A Numeric Offset Is Not a TIME ZONE Name {#example-10}

`'+09:00'` is a numeric offset rather than a zone name and is rejected.
A numeric offset carries no DST transition information and cannot determine calendar boundaries.
Use an IANA zone name such as `'Asia/Seoul'`, or `'UTC'`.
To shift the boundary by a constant amount, use `WITH OFFSET`.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/10.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/10.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE '+09:00'
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2229 - Invalid argument value for function (TIME ZONE).
```


## 11. An Invalid Time Format for OFFSET {#example-11}

OFFSET is a boundary shift in a valid HH:MI format.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/alignment/11.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/alignment/11.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR WITH OFFSET '25:00'
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2229 - Invalid argument value for function (SAMPLE WITH OFFSET).
```
