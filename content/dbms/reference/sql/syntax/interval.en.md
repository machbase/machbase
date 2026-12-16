---
type: docs
title: 'INTERVAL and date arithmetic'
weight: 460
toc: true
---

{{< dbms_since "v9.0.0" >}}

An `INTERVAL` represents a duration. Include the unit as in `INTERVAL '6 hours'`. A bare `INTERVAL
'90'` means 90 seconds and `INTERVAL '01:30'` means one hour and 30 minutes.

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month' AS month_end,
       TIME '23:30' + INTERVAL '2 hours' AS next_time;
```

One month after January 31 is February 29 in this leap year. TIME wraps at midnight to 01:30.

| Expression | Result |
|---|---|
| DATETIME ± INTERVAL | DATETIME |
| DATE ± INTERVAL | DATETIME |
| TIME ± INTERVAL | TIME(9) |
| INTERVAL ± INTERVAL | INTERVAL |
| INTERVAL × n, INTERVAL / n | INTERVAL |

DATE starts at local midnight. Apply months, days and elapsed time in that order. TIME ignores the
month and day components. [Daylight saving example](../../../../time-series-sql/date-arithmetic/)

## Duration literals and units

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

`1-2` means one year and two months. Hours can exceed 24. Minutes range from 0 to 59. Exactly 60 seconds carries into the next minute. Larger seconds fail. The fixed form `INTERVAL 1 HOUR` remains valid.

```sql
SELECT INTERVAL '0.1 second', INTERVAL '0.123456 second',
       INTERVAL '0.123456789 second';
SELECT INTERVAL '1.5 years', INTERVAL '1.5 months',
       INTERVAL '1.5 weeks', INTERVAL '1.5 days';
```

Fractional years round to months. Fractional months use 30 days and fractional days use 24 hours.
Thus 1.5 months gives one month and 15 days, and 1.5 weeks gives ten days and 12 hours. Fractional
seconds allow nine digits.

## Arithmetic and result types

```sql
SELECT INTERVAL '1 month' + INTERVAL '2 days';
SELECT INTERVAL '1 day' - INTERVAL '24 hours';
SELECT -INTERVAL '23:00:00';
SELECT 3 * INTERVAL '5 minutes', INTERVAL '1 day' * 0.5,
       INTERVAL '1 hour' / 2;
```

Subtracting 24 hours from one calendar day retains `1 day -24:00:00`. Scaling truncates whole months
and days toward zero, converts remainders to smaller units and rounds to nanoseconds. Use finite
factors only.

```sql
SELECT CAST('1 mon -2 days +03:00:00' AS INTERVAL) AS span;
SELECT CAST(NULL AS INTERVAL) IS NULL AS is_missing;
SELECT TIME '12:00' + (TIME '01:00' - TIME '23:00') AS t;
```

An interval is usable in expressions. SELECT exposes the final value as VARCHAR. Cast strings from
views, CTEs or derived tables back to INTERVAL. Direct comparison, ordering and grouping of
intervals are unsupported. Compare results after adding each duration to the same starting date.

### Order of date and time operations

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

Adding DATE and TIME first produces a session-based DATETIME ending on May 7 at 01:30. Computing
TIME first wraps at midnight, yielding May 6 at 01:30. Subtracting two times gives a signed
interval. Adding two times or subtracting TIME from an interval is unsupported. NULL propagates.

### Invalid counts and durations

Run these statements individually to see errors 2852, 2853, 2854, 2855 and 2856 respectively.

```sql
SELECT 1 FETCH FIRST -1 ROWS ONLY;
SELECT 1 OFFSET -1;
SELECT INTERVAL '01:60:00';
SELECT INTERVAL '1 hour 2 hours';
SELECT INTERVAL '1 day' / 0;
```

Correct the counts, minute range, repeated unit and zero divisor as follows.

```sql
SELECT 1 FETCH FIRST ROW ONLY;
SELECT 1 OFFSET 0;
SELECT INTERVAL '2 hours';
SELECT INTERVAL '3 hours';
SELECT INTERVAL '1 day' / 2;
```
