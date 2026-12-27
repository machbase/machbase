---
type: dbms
title: Calendar dates with DATE
weight: 70
toc: true
description: Record production dates. Check day counts in leap years, combine a date with a time, and examine the effect of the session time zone.
aliases:
  - /dbms/reference/sql/types/date/
---

{{< dbms_since "v9.0.0" >}}

Use `DATE 'YYYY-MM-DD'` for a calendar date such as a production day. Supply four digits for the
year and two each for month and day. The range is 0001-01-01 through 9999-12-31.

```sql
SELECT DATE '2024-02-29', DATE '2024-03-01' - DATE '2024-02-28';
```

Because 2024 is a leap year, the results are February 29 and a difference of `2` days. Invalid calendar dates are rejected.

## Decide whether you need a time of day {#decide-whether-you-need-a-time-of-day}

| Value | Representation | Basis |
|---|---|---|
| Production date | `DATE '2024-02-29'` | Store only the calendar date. Changing the session time zone has no effect. |
| Start of work on the production date | `DATE '2024-02-29' + TIME '09:00'` | [Start of the day in the session time zone](/dbms/sql/types/time/#work-plan) |
| Schedule in a specific region | [TIMESTAMP WITHOUT TIME ZONE](/dbms/sql/types/local-timestamp/) | Record the region name with the local date and time |

`CAST(d AS DATETIME)` and comparisons with DATETIME use midnight in the session time zone. Conversion fails if the time falls outside the [DATETIME range](/dbms/sql/types/#datetime). For example, you can read a production date in 1900 as a DATE, but you cannot convert it to DATETIME.

## Calendar arithmetic and formatting {#calendar-arithmetic-and-formatting}

```sql
SELECT DATE '2024-02-29' AS d;
SELECT CAST('2024-05-06' AS DATE) AS d;
SELECT DATE '2024-02-29' + 1 AS d,
       DATE '2024-03-01' - DATE '2024-02-29' AS n;
SELECT DATE '2024-02-28' + 1 AS leap_day,
       DATE '2024-03-01' - DATE '2024-02-28' AS elapsed_days;
SELECT TO_CHAR(DATE '2024-05-06', 'YYYY/MM/DD DAY') AS day_label,
       TO_CHAR(TIME '12:34:56.123456789', 'HH24:MI:SS.mmmuuu') AS clock_label;
```

| Calculation | Result | Type |
|---|---|---|
| February 28 + 1 | 2024-02-29 | DATE |
| February 29 + 1 | 2024-03-01 | DATE |
| March 1 − February 29 | 1 | Integer number of days |
| March 1 − February 28 | 2 | Integer number of days |

In `TO_CHAR`, `DAY` is the day of the week and `DD` is the day of the month. `TO_DATE` returns DATETIME. To keep only the calendar date, use `CAST(... AS DATE)` as shown above. See [Month arithmetic and INTERVAL](/dbms/sql/syntax/interval/) for additions at the end of a month.

## Comparisons with timestamps {#date-time}

For assignments and comparisons using `BETWEEN` or `IN`, check the [session time zone and conversion rules](/dbms/query/time-zones/#mixed-time).
