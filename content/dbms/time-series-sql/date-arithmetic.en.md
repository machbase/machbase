---
type: docs
title: '14.10 Date and time arithmetic'
weight: 100
toc: true
---

{{< dbms_since "v9.0.0" >}}

For a daily check at noon, add a calendar day. For a machine that runs for 24 hours, add elapsed
hours. The two schedules diverge when New York starts daylight saving time.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

On March 10 the clock moves forward one hour. Noon is only 23 hours away. After 24 hours the local
time is 13:00.

| tomorrow | elapsed |
|---|---|
| 2024-03-10 12:00:00 | 2024-03-10 13:00:00 |

An ambiguous time in autumn uses the offset after the transition. Supply an explicit offset to
select a particular instant. Use a separate connection and close it after this exercise.

[INTERVAL](../../reference/sql/syntax/interval/) · [SAMPLE BY](../sample/)

## Month ends and leap years

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month',
       DATE '2023-01-31' + INTERVAL '1 month',
       DATE '2024-03-31' - INTERVAL '1 month';
SELECT DATE '2024-02-29' + INTERVAL '1 year';
SELECT DATE '2024-01-31' + INTERVAL '1 month' + INTERVAL '1 month' AS twice,
       DATE '2024-01-31' + INTERVAL '2 months' AS once_only;
```

When the day is missing in the target month, use its last day. Adding one month twice to January 31,
2024 passes through February 29 and reaches March 29. Adding two months at once yields March 31.

## End of daylight saving and compound durations

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
SELECT TO_DATE('2024-11-02 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-11-02 12:00:00') + INTERVAL '24 hours' AS elapsed;
SELECT TO_DATE('2024-03-09 02:30:00') + INTERVAL '1 day'
       = TO_DATE('2024-03-10T07:30:00Z') AS spring_ok;
SELECT TO_DATE('2024-11-02 01:30:00') + INTERVAL '1 day'
       = TO_DATE('2024-11-03T06:30:00Z') AS autumn_ok;
SELECT TO_DATE('2024-02-10 02:30:00') + INTERVAL '1 month 1 day'
       = TO_DATE('2024-03-11T07:30:00Z') AS mixed_ok;
ALTER SESSION SET TIMEZONE = 'UTC';
```

Noon on November 3 is 25 hours after the previous noon. Adding 24 hours yields 11:00. All three
final comparisons are true. Apply months, days and elapsed time in order.
