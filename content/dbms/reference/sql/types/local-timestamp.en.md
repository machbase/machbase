---
type: docs
title: 'TIMESTAMP WITHOUT TIME ZONE'
weight: 90
toc: true
---

{{< dbms_since "v9.0.0" >}}

Store a local appointment in `TIMESTAMP(p) WITHOUT TIME ZONE`. Years range from 0001 to 9999 and
fractional precision from 0 to 9 (default 9). Keep the region in a separate column if needed.

`TIMESTAMP` and `TIMESTAMP WITH TIME ZONE` mean DATETIME. Local timestamps reject `Z` and offsets. Supply the region to recover an instant.

```sql
SELECT CAST('2024-05-07 01:30:00' AS TIMESTAMP WITHOUT TIME ZONE)
       AT TIME ZONE 'Asia/Seoul' AS instant;
```

The resulting DATETIME represents May 6 at 16:30 UTC. Display follows the session time zone.
[Reverse conversion](../../../../time-series-sql/time-zones/)

## Store opening times by region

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

Seoul 09:00:00.1235 rounds to 09:00:00.124 at precision 3. Applying the region locates the instant.
Applying UTC displays 00:00:00.124. The written_utc default records the UTC date and time at
insertion.

```sql
SELECT CAST(opens_at AS DATE), CAST(opens_at AS TIME),
       opens_at + INTERVAL '1 month' AS next_month,
       opens_at - TIMESTAMP WITHOUT TIME ZONE '2024-05-07 08:00:00' AS elapsed
FROM MB90_store_hours
WHERE opens_at >= TIMESTAMP WITHOUT TIME ZONE '2024-05-07 00:00:00'
ORDER BY opens_at;
DROP TABLE MB90_store_hours;
```

Values of this type support comparison, sorting and grouping. The difference here is `01:00:00.124`.
Duration arithmetic ignores DST. Converting a DATE supplies midnight. TIME alone cannot supply a
date. Explicit casts to or from DATETIME use the session zone.

Separate date and time with a space or T. Include seconds, optionally followed by a fraction.
Rounding beyond year 9999 fails.

```sql
SELECT TO_CHAR(TIMESTAMP WITHOUT TIME ZONE '2024-02-29 12:34:56.123456789',
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn') AS stored_value;
```
