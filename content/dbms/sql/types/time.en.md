---
type: dbms
title: Time of day with TIME
weight: 80
toc: true
description: Store a recurring shift start time. Check fractional-second rounding, midnight boundaries, and how adding a date changes the result.
aliases:
  - /dbms/reference/sql/types/time/
---

{{< dbms_since "v9.0.0" >}}

Use `TIME(p)` for a recurring start time. Fractional precision `p` ranges from 0 to 9 and defaults
to 9. Use [INTERVAL](/dbms/sql/syntax/interval/) for durations.

```sql
SELECT CAST('08:30:00.123456789' AS TIME(6));
```

The result is `08:30:00.123457`. Both assignment and CAST round to the specified precision.

| Declaration | Fractional second digits | Time for the same input |
|---|---:|---|
| `TIME(0)` | 0 | `08:30:00` |
| `TIME(3)` | 3 | `08:30:00.123` |
| `TIME(6)` | 6 | `08:30:00.123457` |
| `TIME` or `TIME(9)` | 9 | `08:30:00.123456789` |

Seconds are optional as in `TIME '08:30'`. Values range from 00:00:00 through 23:59:59.999999999.
Hour 24, leap seconds, offsets and values that round into the next day are rejected.

## Combine a work date and start time {#work-plan}

Store the work date, duty status, and start time separately. In the example below, row 101 omits two columns and gets the defaults `TRUE` and 09:00. Row 103 represents a day off and explicitly sets the start time to NULL.

```sql
CREATE LOG TABLE MB90_work_plan (
    employee_id INTEGER,
    on_duty BOOLEAN NOT NULL DEFAULT TRUE,
    work_day DATE,
    starts_at TIME(6) DEFAULT TIME '09:00'
);
INSERT INTO MB90_work_plan (employee_id, work_day)
VALUES (101, DATE '2024-02-29');
INSERT INTO MB90_work_plan VALUES
    (102, TRUE, DATE '2024-03-01', TIME '08:30:00.123456789');
INSERT INTO MB90_work_plan VALUES
    (103, FALSE, DATE '2024-03-01', NULL);
SELECT employee_id, work_day, starts_at
FROM MB90_work_plan
WHERE on_duty
ORDER BY employee_id;
```

| employee_id | work_day | starts_at |
|---|---|---|
| 101 | 2024-02-29 | 09:00:00.000000 |
| 102 | 2024-03-01 | 08:30:00.123457 |

Row 103 is excluded because `WHERE on_duty` evaluates to false. The next example changes the session time zone to Seoul, combines a date and time, and then splits a UTC instant into a date and time in Seoul. First, check the [current session time zone](/dbms/sql/syntax/system-session-alter-syntax/#settings90).

```sql
ALTER SESSION SET TIMEZONE='Asia/Seoul';
SELECT work_day + starts_at AS local_start
FROM MB90_work_plan WHERE employee_id = 101;
SELECT CAST(TO_DATE('2024-05-06T23:00:00Z') AS DATE) AS seoul_day,
       CAST(TO_DATE('2024-05-06T23:00:00Z') AS TIME) AS seoul_time;
```

`local_start` is a DATETIME representing February 29, 2024 at 09:00 in Seoul. May 6 at 23:00 UTC is May 7 at 08:00 in Seoul, so both `seoul_day` and `seoul_time` differ from the original UTC values.

Restore the original session time zone when you finish. If you plan to run the [Python query](/dbms/connect/python/#nano90), keep the table until you complete that step. Finally, drop only the table created for this exercise.

```sql
DROP TABLE MB90_work_plan;
```

## Input near midnight {#input-near-midnight}

The following statement rounds to 24:00:00 and returns `ERR-02040`. Increase the precision to keep more fractional digits. To record that a calculation crossed into the next day, [combine the date and time before applying the interval](/dbms/sql/syntax/interval/#order-of-date-and-time-operations).

```sql
SELECT CAST('23:59:59.5' AS TIME(0));
```

## Check the range after rounding {#round-limit}

For `TIME(p)` and `TIMESTAMP(p) WITHOUT TIME ZONE`, the **rounded result** must fit the range at the specified fractional precision.
For example, `23:59:59.9999` rounds past the end of the day in `TIME(3)`. Out-of-range values raise `ERR-02040` for INSERT and APPEND. Check rejected APPEND rows and [time type conversions](/dbms/query/time-zones/#mixed-time).
