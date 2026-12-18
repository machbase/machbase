---
type: dbms-v2
title: ALIGN TO · Bucket boundaries and time zones
weight: 50
toc: true
original: /dbms/time-series-sql/sample/alignment/
description: Choose whether to align intervals to the first observation or to calendar boundaries.
---

If collection begins at 9:02 a.m., the first five-minute interval can begin at 9:00 or 9:02. Use the same time zone and alignment to compare devices at the same times.

{{< dbms_since "v9.0.0" >}}

To produce a "daily aggregate" you must first decide **when a day begins**. Midnight in Seoul and midnight in Bangkok are not the same moment, so even on the same data the aggregate changes depending on which midnight you use. `ALIGN TO` sets this bucket origin.

The default `CALENDAR` uses **the session's UTC offset**. The result can therefore change with the settings of the connecting client. To get the same boundaries regardless of the execution environment, **state** the zone explicitly, as in `ALIGN TO CALENDAR TIME ZONE 'UTC'`. For batch aggregates and reports, stating it is always the safer choice.

In `SAMPLE BY`, `TIME ZONE` changes **only the bucket boundaries**. It leaves the interpretation of date strings in `WHERE` and the display time zone of DATETIME values unchanged.

The motor readings in the first three examples span the first 50 seconds after **midnight on January 1, 2027 in Seoul**. Compare the date assigned to the same 18 rows in each query.

| Boundary time zone | Local date of observations | Start of that date in UTC |
|---|---|---|
| [UTC](#example-1) | 2026-12-31 | 2026-12-31 00:00 |
| [Seoul](#example-2) | 2027-01-01 | 2026-12-31 15:00 |
| [Bangkok](#example-3) | 2026-12-31 | 2026-12-30 17:00 |

Each query counts 18 observations. In Seoul it is New Year's Day. In Bangkok it is still the previous day.

Midnight in Seoul falls at 15:00 UTC on the preceding day. Midnight in Bangkok falls at 17:00 UTC on the preceding day. Their **daily** totals can differ. Their **hourly** boundaries can coincide because the time difference is a whole number of hours. For other regions, check whether the difference is a whole multiple of the aggregation interval.

There are three alignment modes.

| Setting | Bucket origin |
|---|---|
| `ALIGN TO CALENDAR TIME ZONE 'region'` | Local calendar boundaries, such as midnight or the start of the hour |
| `... WITH OFFSET '00:30'` | Shifts the calendar boundary by 30 minutes |
| `ALIGN TO FIRST OBSERVATION` | The minimum observation time **per series** |

`FIRST OBSERVATION` sets a separate origin for each series, so the bucket times can drift apart (example 6). To compare devices on one timeline, use `CALENDAR`. `FIRST OBSERVATION` starts at the earliest observation that passes `WHERE`. It cannot be combined with explicit `FROM` or `TO` bounds.

Stating `FROM` under `CALENDAR` makes that time **both the output start and the bucket origin** (example 7). Use it when you need an origin other than the calendar boundary.

A local calendar day can be shorter or longer than 24 hours. In Berlin, the two midnights surrounding March 31, 2024 are 23 hours apart. On October 27 they are 25 hours apart ([example 8](#example-8), [example 9](#example-9)). In each result, subtract the timestamp of the second bucket from the next one and divide the nanoseconds by `3,600,000,000,000` to get elapsed hours. In `MAX AGE` and `MAX GAP`, `1d` always means 24 hours.

For `TIME ZONE`, use an IANA zone name included with the product. The examples use `Asia/Seoul`, `Asia/Bangkok`, `Europe/Berlin`, and `UTC`. A numeric offset such as `'+09:00'` is not a zone name and cannot be used (example 10). That is because a numeric offset carries no DST information and cannot determine calendar boundaries. To shift the boundary slightly, use `WITH OFFSET`.

The daily examples below display absolute timestamps in nanoseconds. Compare them to see where midnight falls for each region.

The full definition of the writing order and argument restrictions is in [the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](/dbms-v2/sql/syntax/sample-fill-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Midnight UTC](#example-1) | Success |
| 2 | [Midnight in Seoul](#example-2) | Success |
| 3 | [Midnight in Bangkok](#example-3) | Success |
| 4 | [Shift midnight by 30 minutes with OFFSET](#example-4) | Success |
| 5 | [Shared 2-second buckets on a calendar boundary](#example-5) | Success |
| 6 | [2-second buckets from each series' first observation](#example-6) | Success |
| 7 | [Setting a 2-second axis with a 1-second origin via FROM](#example-7) | Success |
| 8 | [A 23-hour day when daylight saving starts](#example-8) | Success |
| 9 | [A 25-hour day when daylight saving ends](#example-9) | Success |
| 10 | [A numeric offset is not a TIME ZONE name](#example-10) | Expected error |
| 11 | [An invalid time format for OFFSET](#example-11) | Expected error |

## 1. Midnight UTC {#example-1}

With `TIME ZONE 'UTC'`, daily buckets begin at midnight UTC. The exercise reference time, 2027-01-01 00:00 +09:00, is 2026-12-31 15:00 UTC. This bucket therefore starts at 2026-12-31 00:00 UTC, or `1798675200000000000`. All 18 readings fall on this day. Compare the start value with those in the next examples.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/01.json)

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


## 2. Midnight in Seoul {#example-2}

Switching to `Asia/Seoul` makes the bucket start `1798729200000000000`. That is 15 hours later than example 1 and exactly equal to the reference time. The data is unchanged, but the start of the day has moved. This is why a "daily aggregate" over the same data gives a different answer in each zone.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/02.json)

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


## 3. Midnight in Bangkok {#example-3}

The midnight boundary of `Asia/Bangkok` (UTC+7) is `1798650000000000000`. Midnight arrives 2 hours later than in Seoul, so the day containing the reference time starts 22 hours earlier than it does on the Seoul basis. Agree with your stakeholders up front on which zone defines "a day" in a report.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/03.json)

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


## 4. Shift midnight by 30 minutes with OFFSET {#example-4}

`WITH OFFSET '00:30'` moves the Seoul midnight boundary 30 minutes later. The day boundary becomes 00:30, and the reference time of 00:00 falls into **the bucket that started at 00:30 the previous day**. So the bucket start is `1798644600000000000`, 23 hours 30 minutes earlier than in example 2. Use it when a business day differs from midnight, as in a plant whose shift starts at 00:30.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/04.json)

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

A and B are aggregated together into 2-second buckets. With `CALENDAR` alignment the two series share **the same boundaries** (0, 2, and 4 seconds). A gives 20, 24, and 30 at 0, 2, and 4 seconds, and B gives 10 and 16 at 0 and 4 seconds. The bucket times match, so the values of the two machines can be placed in the same row and compared.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/05.json)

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

Switching to `ALIGN TO FIRST OBSERVATION` changes the result. A's first observation is at 0 seconds, so its buckets are 0, 2, and 4 seconds as in example 5, but B's first observation is at 1 second, so B's buckets become **1 and 3 seconds**.

When the origin differs per series the bucket times fall out of step and cannot be compared side by side. Use `CALENDAR` when viewing several machines together, and `FIRST OBSERVATION` when you want to count intervals from one machine's start of operation.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/06.json)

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

Setting `FROM` to 1 second makes the bucket origin 1 second, giving `[1,3)`, `[3,5)`, and `[5,7)`. The `[1,3)` bucket receives the 2-second observation and gives 24, `[3,5)` is empty and NULL, and `[5,7)` gives 30 from the 5-second observation. The 0-second observation is earlier than the origin and does not appear in the output. When you need an origin other than the calendar boundary, set the axis directly with `FROM` like this.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/07.json)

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


## 8. A 23-hour day when daylight saving starts {#example-8}

At the spring daylight saving transition in `Europe/Berlin`, successive bucket starts are first 86,400 seconds (24 hours) apart and then 82,800 seconds (**23 hours**) apart. Clocks advance by one hour. Using a constant 24-hour denominator for daily rates gives an incorrect value on this day.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/08.json)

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


## 9. A 25-hour day when daylight saving ends {#example-9}

At the autumn transition the day lasts 90,000 seconds, or **25 hours**. Clocks move back one hour and a local time occurs twice. For local calendar days, choose `ALIGN TO CALENDAR`. For intervals of exactly 24 hours, use a fixed duration.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/09.json)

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

`'+09:00'` is a numeric offset rather than a zone name and is rejected. A numeric offset carries no DST transition information and cannot determine calendar boundaries. Use an IANA zone name such as `'Asia/Seoul'`, or `'UTC'`. To shift the boundary by a constant amount, use `WITH OFFSET`.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/10.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/10.json)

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

Write a valid `HH:MI` time in `WITH OFFSET`. Hour 25 is invalid. To move the boundary 30 minutes later, use `00:30` as in [example 4](#example-4).

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/alignment/11.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/alignment/11.json)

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
