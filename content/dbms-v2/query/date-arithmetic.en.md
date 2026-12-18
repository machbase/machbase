---
type: dbms-v2
title: Calendar dates and elapsed time
weight: 100
toc: true
original: /dbms/time-series-sql/date-arithmetic/
description: Schedule inspections at the same local time each day and calculate when equipment has run for 24 hours.
---

{{< v2-path "Working with local time" "Input timestamp" "Session time zone" "Calendar or elapsed interval" "Display time zone" >}}

For totals by local work shift, check the transition dates on the [regional clocks](/dbms-v2/query/time-zones/) first.

{{< dbms_since "v9.0.0" >}}

Starting at local noon, you would use different calculations for the next scheduled inspection and for the instant at which the equipment has run for 24 hours. The SQL below requires no tables. Run it on a separate connection because it changes the session time zone.

| Target time | Interval to add | March 10, 2024 in New York | November 3, 2024 in New York |
|---|---|---|---|
| Local noon the next day | `INTERVAL '1 day'` | Noon after 23 hours | Noon after 25 hours |
| Exactly 24 hours of operation | `INTERVAL '24 hours'` | 1 p.m. | 11 a.m. |

Both columns start at noon on the previous day. Compare the spring results first.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

On March 10, clocks advance by an hour. Local noon arrives after 23 hours. After 24 hours the clock reads 1 p.m.

| tomorrow | elapsed |
|---|---|
| 2024-03-10 12:00:00 | 2024-03-10 13:00:00 |

An ambiguous time in autumn uses the offset after the transition. Supply an explicit offset to select a particular instant. Use a separate connection and close it after this exercise.

[INTERVAL](/dbms-v2/sql/syntax/interval/) · [SAMPLE BY](/dbms-v2/query/sample/)

## Month ends and leap years {#month-ends-and-leap-years}

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month',
       DATE '2023-01-31' + INTERVAL '1 month',
       DATE '2024-03-31' - INTERVAL '1 month';
SELECT DATE '2024-02-29' + INTERVAL '1 year';
SELECT DATE '2024-01-31' + INTERVAL '1 month' + INTERVAL '1 month' AS twice,
       DATE '2024-01-31' + INTERVAL '2 months' AS once_only;
```

If the target month has no such date, the calculation uses its last day. Compare the date portion of each result.

| Calculation | Resulting date |
|---|---|
| January 31, 2024 + one month | 2024-02-29 |
| January 31, 2023 + one month | 2023-02-28 |
| March 31, 2024 − one month | 2024-02-29 |
| February 29, 2024 + one year | 2025-02-28 |
| January 31, 2024 + one month + one month | 2024-03-29 |
| January 31, 2024 + two months | 2024-03-31 |

For month-end inspections, decide whether to keep the original date as the basis for the second month. Once the day has been adjusted to February 29, adding another month lands on the 29th again.

## End of daylight saving and compound durations {#end-of-daylight-saving-and-compound-durations}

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

Noon on November 3 is 25 hours after noon on the previous day. After exactly 24 hours, the clock reads 11 a.m. The last three comparisons all return true.

- `spring_ok` interprets 02:30, skipped by the local clock, as 07:30 UTC.
- `autumn_ok` uses the offset after the transition for the repeated 01:30, giving 06:30 UTC.
- In `mixed_ok`, adding one month to February 10 crosses the March transition. The components of a mixed interval apply in order, starting with months, then days, then elapsed time.

The final `ALTER SESSION` sets the time zone to UTC. If the original time zone was different, restore it or close the practice connection.
