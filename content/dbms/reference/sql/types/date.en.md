---
type: docs
title: 'DATE'
weight: 70
toc: true
---

{{< dbms_since "v9.0.0" >}}

Use `DATE 'YYYY-MM-DD'` for a calendar date such as a production day. Supply four digits for the
year and two each for month and day. The range is 0001-01-01 through 9999-12-31.

```sql
SELECT DATE '2024-02-29', DATE '2024-03-01' - DATE '2024-02-28';
```

2024 is a leap year. The query returns February 29 and a difference of `2` days. Invalid calendar
dates are rejected.

Changing the session time zone leaves the date intact. `CAST(d AS DATETIME)` and comparisons with
DATETIME use midnight in the session zone. Conversion fails outside the DATETIME range.

## Calendar arithmetic and formatting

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

Adding 1 to February 28, 2024 yields February 29. Subtracting dates gives whole days. In `TO_CHAR`,
`DAY` is the weekday and `DD` the day of the month. `TO_DATE` returns DATETIME.
