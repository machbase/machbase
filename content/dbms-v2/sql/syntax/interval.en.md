---
type: dbms-v2
title: INTERVAL and date and time arithmetic
weight: 460
toc: true
description: Distinguish calendar months and days from elapsed time. Check calculations across midnight and the resulting types.
original: /dbms/reference/sql/syntax/interval/
---

{{< dbms_since "v9.0.0" >}}

Use `INTERVAL` to postpone a scheduled inspection by a month or add two hours to the end of a shift. Without a unit, `INTERVAL '90'` means 90 seconds. `INTERVAL '01:30'` means 1 hour and 30 minutes. To specify 90 minutes explicitly, write `INTERVAL '90 minutes'`.

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month' AS month_end,
       TIME '23:30' + INTERVAL '2 hours' AS next_time;
```

In a leap year, one month after January 31 is February 29. A TIME value wraps past midnight to 01:30.

| Expression | Result |
|---|---|
| DATETIME ± INTERVAL | DATETIME |
| DATE ± INTERVAL | DATETIME |
| TIME ± INTERVAL | TIME(9) |
| INTERVAL ± INTERVAL | INTERVAL |
| INTERVAL × n, INTERVAL / n | INTERVAL |

DATE starts at midnight in the session time zone. Composite intervals apply months, then days, then elapsed time. TIME ignores the month and day components. See [Calculations on daylight saving transition days](/dbms-v2/query/date-arithmetic/).

## Duration literals and units {#duration-literals-and-units}

Units ignore case. Use mon for months and m for minutes. Combine repeated units before input. Each
component can have its own sign.

```sql
SELECT INTERVAL '90 minutes' AS elapsed;
SELECT INTERVAL '1 month -2 days 3 hours' AS mixed;
SELECT INTERVAL '2 months 3 days 04:05:06.123456789' AS span;
SELECT INTERVAL '1 yr 2 mons 1 w 1 d 2 h 30 min 3 s 1 ms 2 us 3 ns' AS span;
```

| Unit | Spellings |
|---|---|
| Year | year, years, yr, yrs |
| Month | month, months, mon, mons |
| Week | week, weeks, w |
| Day | day, days, d |
| Hour | hour, hours, hr, hrs, h |
| Minute | minute, minutes, min, mins, m |
| Second | second, seconds, sec, secs, s |
| ms | millisecond, milliseconds, ms |
| µs | microsecond, microseconds, us |
| ns | nanosecond, nanoseconds, ns |

```sql
SELECT INTERVAL '1-2' YEAR TO MONTH AS months,
       INTERVAL '1 02:30:00.123' DAY TO SECOND AS span;
SELECT INTERVAL '90' AS seconds_only, INTERVAL '01:30' AS hour_minute,
       INTERVAL '25:00:00' AS long_span, INTERVAL '1' HOUR AS one_hour;
```

`1-2` means 1 year and 2 months. Interval hours can exceed 24. Minutes range from 0 to 59. Exactly 60 seconds carries over to the next minute, and a value greater than 60 is an error. The earlier fixed-length notation `INTERVAL 1 HOUR` is still supported.

```sql
SELECT INTERVAL '0.1 second', INTERVAL '0.123456 second',
       INTERVAL '0.123456789 second';
SELECT INTERVAL '1.5 years', INTERVAL '1.5 months',
       INTERVAL '1.5 weeks', INTERVAL '1.5 days';
```

Fractional years are converted to months and rounded. A fractional month is based on 30 days, and a fractional day on 24 hours. For example, 1.5 months equals 1 month and 15 days, and 1.5 weeks equals 10 days and 12 hours. Fractional seconds allow up to nine digits.

## Arithmetic and result types {#arithmetic-and-result-types}

```sql
SELECT INTERVAL '1 month' + INTERVAL '2 days';
SELECT INTERVAL '1 day' - INTERVAL '24 hours';
SELECT -INTERVAL '23:00:00';
SELECT 3 * INTERVAL '5 minutes', INTERVAL '1 day' * 0.5,
       INTERVAL '1 hour' / 2;
```

On a daylight saving transition, reaching the same local time tomorrow can take 23 or 25 hours. Subtracting 24 hours from one calendar day therefore leaves `1 day -24:00:00`. When scaling intervals, the month and day parts are truncated toward zero. Remainders are converted to smaller units, with rounding at nanosecond precision. Only finite numbers are allowed.

```sql
SELECT CAST('1 mon -2 days +03:00:00' AS INTERVAL) AS span;
SELECT CAST(NULL AS INTERVAL) IS NULL AS is_missing;
SELECT TIME '12:00' + (TIME '01:00' - TIME '23:00') AS t;
```

An interval is usable in expressions. SELECT exposes the final value as VARCHAR. Cast strings from
views, CTEs or derived tables back to INTERVAL. Direct comparison, ordering and grouping of
intervals are unsupported. Compare results after adding each duration to the same starting date.

### Order of date and time operations {#order-of-date-and-time-operations}

```sql
SELECT DATE '2024-05-06' - TIME '01:00' AS previous_hour,
       TIME '11:00' + DATE '2024-05-06' AS meeting;
SELECT DATE '2024-05-06' + TIME '23:30' + INTERVAL '2 hours' AS finish_at,
       DATE '2024-05-06' + (TIME '23:30' + INTERVAL '2 hours') AS same_day;
SELECT TIME '00:30' - INTERVAL '1 hour' AS previous,
       TIME '10:00' + INTERVAL '1 month 1 day 2 hours' AS hours_only,
       TIME '01:00' - TIME '23:00' AS elapsed;
SELECT TIME '10:30:00.123456' + INTERVAL '0.000000789 second';
SELECT CAST(TIME '10:30:00.1' + INTERVAL '0.12356 second' AS TIME(3));
SELECT CAST(NULL AS TIME) + INTERVAL '1 hour',
       TIME '01:00' - CAST(NULL AS TIME);
```

| Order of operations | Result of adding two hours to May 6 at 23:30 |
|---|---|
| `DATE + TIME + INTERVAL` | Attach the date first and calculate as DATETIME. May 7 at 01:30. |
| `DATE + (TIME + INTERVAL)` | Add to TIME first and wrap at midnight. May 6 at 01:30. |

Use the first order for night shifts that cross a date boundary. Subtracting two TIME values gives a signed interval. Adding two TIME values or subtracting TIME from an interval is invalid. A NULL input produces a NULL result.

### Invalid counts and durations {#invalid-counts-and-durations}

The first two statements specify an invalid [row count and starting offset](/dbms-v2/sql/syntax/select-syntax/). The others show invalid INTERVAL minutes, a repeated unit, and division by zero. They produce errors 2852, 2853, 2854, 2855, and 2856, respectively. Check one statement at a time.

```sql
SELECT 1 FETCH FIRST -1 ROWS ONLY;
SELECT 1 OFFSET -1;
SELECT INTERVAL '01:60:00';
SELECT INTERVAL '1 hour 2 hours';
SELECT INTERVAL '1 day' / 0;
```

These examples correct the counts, minute range, repeated unit, and division by zero.

```sql
SELECT 1 FETCH FIRST ROW ONLY;
SELECT 1 OFFSET 0;
SELECT INTERVAL '2 hours';
SELECT INTERVAL '3 hours';
SELECT INTERVAL '1 day' / 2;
```
