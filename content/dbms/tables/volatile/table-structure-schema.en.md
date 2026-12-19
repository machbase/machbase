---
type: dbms
title: Design VOLATILE keys for state and hourly data
weight: 20
toc: true
description: Use separate keys for the latest row per device and one aggregate per sensor per hour.
nextstep: tables/volatile/create-alter-drop
aliases:
  - /dbms/volatile-table-usage/table-structure-schema/
  - /dbms-9.0/volatile-table-usage/table-structure-schema/
---

{{< dbms_since >}}

A device ID alone is enough for its current state. To retain averages for both 10:00 and 11:00
for the same sensor, include time in the key as well.

| What one row represents | Example key | Update rule |
|---|---|---|
| Current device state | `DEV-01` | Update the same device’s row with the latest value |
| Hourly sensor aggregate | `TEMP-01:2026010110` | Update only when both the sensor and hour match |

Before replacing current state, check that the newly arrived record was measured later. When devices
report at different intervals, retain the last measurement time for each one too.

<a id="primary-key-design-primary-key"></a>

## PRIMARY KEY design {#primary-key-design}

A VOLATILE table can be created without a PRIMARY KEY. PK lookups and `ON DUPLICATE KEY UPDATE` require one.

### Single PRIMARY KEY {#single-primary-key}

```sql
CREATE VOLATILE TABLE ch10_schema_state (
    device_id  VARCHAR(32) PRIMARY KEY,
    state      VARCHAR(16),
    updated_at DATETIME
);
```

### When a composite key is needed {#when-a-composite-key-is-needed}

If a combination of columns uniquely identifies a row, encode that combination in a separate PRIMARY
KEY column.

```sql
CREATE VOLATILE TABLE ch10_schema_hourly (
    key_id     VARCHAR(96) PRIMARY KEY,
    sensor_id  VARCHAR(64),
    hour_ts    DATETIME,
    avg_value  DOUBLE,
    sample_cnt INTEGER
);

-- Insert a value with a combined key
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-01:2026010110', 'TEMP-01', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 23.5, 60);
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-01:2026010111', 'TEMP-01', TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'), 24.1, 60);
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-02:2026010110', 'TEMP-02', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 21.0, 60);

-- Query by the combined key
SELECT sensor_id, avg_value FROM ch10_schema_hourly
 WHERE key_id = 'TEMP-01:2026010110';
```

The result is `TEMP-01`, 23.5. The value 24.1 at 11:00 and another sensor’s reading of 21.0 have
different keys, so they are excluded. When composing keys, define a stable way to combine sensor
ID and time, including the time zone and date field widths.

### Use with ON DUPLICATE KEY UPDATE {#use-with-on-duplicate-key-update}

```sql
-- Update when the PRIMARY KEY already exists
INSERT INTO ch10_schema_state VALUES ('DEV-01', 'ONLINE', NOW)
ON DUPLICATE KEY UPDATE SET state = 'ONLINE', updated_at = NOW;
```

### Considerations {#considerations}

- Without a PRIMARY KEY, a VOLATILE table cannot use PK-based operations such as UPSERT or a PK lookup.
- PRIMARY KEY values must be unique. Use `ON DUPLICATE KEY UPDATE` to update an existing row when a repeated key arrives, provided the table has no AUTO_INCREMENT column.
- Specify just one PRIMARY KEY column.

<a id="volatile-table-design"></a>

## VOLATILE table design {#volatile-table-design-2}

VOLATILE tables keep data only in memory and lose it on server restart. The table definition
remains. Decide which data can be lost and how to reload it. Use these tables for state or caches
shared by multiple sessions that do not need to survive a restart.

After setting the [usage criteria](/dbms/tables/volatile/overview-use-criteria/#use-cases-volatile),
check [what DDL preserves](/dbms/tables/volatile/create-alter-drop/#differences-persistence-ddl)
and [reloading after a restart](/dbms/tables/volatile/operations-lifecycle/#data-loss). For
frequent reads and updates, check [REDBLACK indexes](/dbms/tables/volatile/index-performance/#index-strategy-red-black)
and [duplicate key handling](/dbms/tables/volatile/data-input-mutation/#on-duplicate-key-update)
separately.

Clean up the example tables as follows.

```sql
DROP TABLE ch10_schema_hourly;
DROP TABLE ch10_schema_state;
```

## Status and schedule columns {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

Store the current device state as BOOLEAN. Use NULL before any state has arrived and FALSE for
a stopped device. In Cluster Edition, check for NULL before inserting.

[Type ranges and constraints](/dbms/sql/types/)
