---
type: dbms
title: TIMESTAMP WITHOUT TIME ZONE
weight: 90
toc: true
description: Store a local date and time from a schedule and use a region name to find the actual instant. Check when conversion to UTC changes the date.
aliases:
  - /dbms/reference/sql/types/local-timestamp/
---

{{< dbms_since "v9.0.0" >}}

{{< sql_syntax name="local-time" >}}

To schedule maintenance at 9 a.m. local time at each plant, store the date and time as `TIMESTAMP(p) WITHOUT TIME ZONE` and keep the region name in a separate column. Years range from 0001 to 9999. Fractional seconds take 0 to 9 digits, with a default of 9.

| Information to retain | Example | Type to use |
|---|---|---|
| Local schedule | Opening time at the Seoul plant on May 7 | `TIMESTAMP WITHOUT TIME ZONE` and a region name |
| The same time every day | 9 a.m. | [TIME](/dbms/sql/types/time/) |
| The instant a sensor sent a reading | May 7 at 00:00 UTC | `DATETIME` |

`TIMESTAMP` and `TIMESTAMP WITH TIME ZONE` mean DATETIME. Local timestamps reject `Z` and offsets. Supply the region to recover an instant.

```sql
SELECT CAST('2024-05-07 01:30:00' AS TIMESTAMP WITHOUT TIME ZONE)
       AT TIME ZONE 'Asia/Seoul' AS instant;
```

The result is a DATETIME corresponding to May 6 at 16:30 UTC. Its display depends on the session time zone. See [Convert in both directions with a time zone](/dbms/query/time-zones/).

## Opening schedules by region {#opening-schedules-by-region}

```sql
CREATE LOG TABLE MB90_store_hours (
    id INTEGER,
    opens_at TIMESTAMP(3) WITHOUT TIME ZONE,
    zone_name VARCHAR(64),
    written_utc TIMESTAMP WITHOUT TIME ZONE DEFAULT UTC_TIMESTAMP()
);
INSERT INTO MB90_store_hours(id, opens_at, zone_name)
VALUES (1, '2024-05-07 09:00:00.1235', 'Asia/Seoul');
SELECT opens_at,
       (opens_at AT TIME ZONE zone_name) AT TIME ZONE 'UTC' AS opens_utc
FROM MB90_store_hours WHERE id = 1;
```

| Step | Result |
|---|---|
| Store fractional seconds rounded to three digits | `2024-05-07 09:00:00.124` |
| `AT TIME ZONE zone_name` | The instant corresponding to 9 a.m. in Seoul |
| `AT TIME ZONE 'UTC'` | `2024-05-07 00:00:00.124` |

`written_utc` records the UTC date and time when the row was inserted. It is independent of the opening time.

```sql
SELECT CAST(opens_at AS DATE), CAST(opens_at AS TIME),
       opens_at + INTERVAL '1 month' AS next_month,
       opens_at - TIMESTAMP WITHOUT TIME ZONE '2024-05-07 08:00:00' AS elapsed
FROM MB90_store_hours
WHERE opens_at >= TIMESTAMP WITHOUT TIME ZONE '2024-05-07 00:00:00'
ORDER BY opens_at;
```

After checking next month’s opening time and the elapsed time, drop only the table you created for this exercise.

```sql
DROP TABLE MB90_store_hours;
```

You can compare, sort, and group values of the same type. The difference from 08:00 is `01:00:00.124`. Without a region, daylight saving time does not affect interval arithmetic. Converting DATE to this type sets the time to midnight. TIME alone cannot supply a date. A direct CAST to or from DATETIME uses the session time zone.

Separate date and time with a space or T. Include seconds, optionally followed by a fraction.
Rounding beyond year 9999 fails.

```sql
SELECT TO_CHAR(TIMESTAMP WITHOUT TIME ZONE '2024-02-29 12:34:56.123456789',
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn') AS stored_value;
```

## Check the range after rounding {#round-limit}

For `TIME(p)` and `TIMESTAMP(p) WITHOUT TIME ZONE`, the **rounded result** must fit the range at the specified fractional precision.
For example, `23:59:59.9999` rounds past the end of the day in `TIME(3)`. Out-of-range values raise `ERR-02040` for INSERT and APPEND. Check rejected APPEND rows and [time type conversions](/dbms/query/time-zones/#mixed-time).
