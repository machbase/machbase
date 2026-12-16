---
type: docs
title: 'TIME'
weight: 80
toc: true
---

{{< dbms_since "v9.0.0" >}}

Use `TIME(p)` for a recurring start time. Fractional precision `p` ranges from 0 to 9 and defaults
to 9. Use [INTERVAL](../../syntax/interval/) for durations.

```sql
SELECT CAST('08:30:00.123456789' AS TIME(6));
```

The result is `08:30:00.123457`. Both assignment and CAST round to the specified precision.

Seconds are optional as in `TIME '08:30'`. Values range from 00:00:00 through 23:59:59.999999999.
Hour 24, leap seconds, offsets and values that round into the next day are rejected.

## Combine a work date and start time {#work-plan}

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

Employee 103 is off duty. Adding the date and time below yields a DATETIME in Seoul. May 6 at 23:00
UTC falls on May 7 at 08:00 in Seoul.

```sql
ALTER SESSION SET TIMEZONE='Asia/Seoul';
SELECT work_day + starts_at AS local_start
FROM MB90_work_plan WHERE employee_id = 101;
SELECT CAST(TO_DATE('2024-05-06T23:00:00Z') AS DATE) AS seoul_day,
       CAST(TO_DATE('2024-05-06T23:00:00Z') AS TIME) AS seoul_time;
```

Drop the table after the [Python query](../../../../development-tools-integration/python/#nano90).

```sql
DROP TABLE MB90_work_plan;
```

The following value rounds into the next day and raises error 2040.

```sql
SELECT CAST('23:59:59.5' AS TIME(0));
```
