---
type: docs
title: '5.9 Usage Patterns and Scenarios'
weight: 90
toc: true
aliases:
  - /dbms-9.0/tag-table-usage/patterns-scenarios/
---

{{< dbms_since >}}

Each example is independent. Check for conflicting objects before creating
tables. Define tag names, the meaning of one observation, value units, and
missing-data policy before applying DDL.

<a id="use-cases-tag"></a>

## Use Cases

### IoT Sensor Data

Manage sensor data from factories, buildings, and infrastructure in one TAG table.

```sql
CREATE TAG TABLE factory_sensor (
    name        VARCHAR(128) PRIMARY KEY,
    time        DATETIME     BASETIME,
    temperature DOUBLE,
    vibration   DOUBLE,
    current     DOUBLE
);

-- One row groups measurements from the same equipment observation.
INSERT INTO factory_sensor VALUES (
    'F01/LINE-A/MOTOR-01',
    NOW,
    75.3, 0.15, 2.4
);
```

This model stores simultaneous measurements from one device in multiple
columns. For per-measurement tags such as `.../TEMP` and `.../VIBRATION`,
consider a single-value `name, time, value` model. Represent differences in
measurement times with NULL and quality status.

### Energy Monitoring

Collect electricity, gas, and water meter data over time.

```sql
CREATE TAG TABLE energy_meter (
    meter_id  VARCHAR(64) PRIMARY KEY,
    time      DATETIME    BASETIME,
    kwh       DOUBLE,
    voltage   DOUBLE,
    current   DOUBLE
);
```

If `kwh` is cumulative, AVG(kwh) is the average meter reading, not interval
consumption. Calculate consumption from boundary differences with rules
for resets, replacements, and missing values. Distinguish power kW from
energy kWh and record units in metadata or the ingestion contract.

### Vehicle and Asset Tracking

Record GPS coordinates and speed as time series.

```sql
CREATE TAG TABLE vehicle_track (
    vehicle_id VARCHAR(32) PRIMARY KEY,
    time       DATETIME    BASETIME,
    lat        DOUBLE,
    lon        DOUBLE,
    speed      DOUBLE,
    heading    DOUBLE
);
```

Specify coordinate reference systems and latitude, longitude, and speed
units in the ingestion contract. Replacing missing positions with 0 makes
them indistinguishable from real coordinates. Creating this table does
not automatically provide spatial indexes or route matching. Query by
vehicle/time range first, then perform the required analysis.

### Unsuitable Cases

- A different tag name for every record (exploding tag counts)
- Frequent full-data UPDATE without tag/time limits
- Simple event logs (prefer LOG tables)


## Verify Results and Clean Up

For the IoT example, verify that the following query returns the three
measurements in one row.

```sql
SELECT name, time, temperature, vibration, current FROM factory_sensor;
DROP TABLE factory_sensor;
DROP TABLE energy_meter;
DROP TABLE vehicle_track;
```

Apply cleanup only to tables actually created on this page.

## Aggregate readings from sensors in a building {#building-sensors}

{{< dbms_since "v9.0.0" >}}

How much did building 4 use in one day? Assets 5 and 7 share meter M5.
Adding their individual totals counts M5 twice. Use `IN` to select meters for the building total
and `JOIN` to show readings for each asset.

Run the steps in order in an empty Standard Edition practice schema. The last step drops all five example tables.

[Download the complete SQL example](/assets/dbms-9.0/building-sensors.sql)

### Set up the hierarchy and readings

In BIM_NODE, `parent_id` identifies the parent. Floor 40 and asset 7 are directly under building 4.
Assets 5 and 6 are on floor 40. M6 has no readings yet. M9 is outside building 4.

```sql
CREATE TRANSACTION TABLE BIM_NODE (
    node_id LONG PRIMARY KEY, parent_id LONG, tag_name VARCHAR(80)
);
INSERT INTO BIM_NODE VALUES (4, 0, NULL);
INSERT INTO BIM_NODE VALUES (40, 4, NULL);
INSERT INTO BIM_NODE VALUES (5, 40, 'M5');
INSERT INTO BIM_NODE VALUES (6, 40, 'M6');
INSERT INTO BIM_NODE VALUES (7, 4, 'M5');

CREATE TAG TABLE BIM_USAGE (
    name VARCHAR(80) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO BIM_USAGE VALUES ('M5', TO_DATE('2026-01-01 01:00:00'), 2);
INSERT INTO BIM_USAGE VALUES ('M5', TO_DATE('2026-01-01 02:00:00'), 9);
INSERT INTO BIM_USAGE VALUES ('M9', TO_DATE('2026-01-01 01:00:00'), 100);
EXEC TABLE_FLUSH(BIM_USAGE);
```

### Calculate the building total

The building and floor have no sensor name. Traverse them before removing null names.
Include the start of January 1 and exclude the start of January 2 to avoid counting midnight twice.

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT COUNT(*) AS samples, SUM(d.value) AS total_value
FROM BIM_USAGE d
WHERE d.name IN (SELECT sensor FROM tree WHERE sensor IS NOT NULL)
  AND d.time >= TO_DATE('2026-01-01')
  AND d.time < TO_DATE('2026-01-02');
```

Only M5 contributes readings, 2 and 9, for **2 samples totaling 11**. For the inverse filter,
remove NULLs from the list or use `NOT EXISTS`. A NULL in a `NOT IN` list can make the comparison UNKNOWN.

### Show usage by asset

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT t.id, t.sensor, COUNT(*) AS samples, SUM(d.value) AS total_value
FROM tree t JOIN BIM_USAGE d ON t.sensor = d.name
GROUP BY t.id, t.sensor ORDER BY t.id;
```

| ID | SENSOR | SAMPLES | TOTAL_VALUE |
|---:|---|---:|---:|
| 5 | M5 | 2 | 11 |
| 7 | M5 | 2 | 11 |

This query uses all readings. Adding the two rows gives 4 samples totaling 22.
Even recursive `UNION` retains both nodes because it compares entire rows and their IDs differ.

### Include sensors without readings

Select `DISTINCT` names in a second CTE. Keep the time range in the `LEFT JOIN` ON clause.
Moving it to WHERE removes M6. Use `COUNT(d.name)` because `COUNT(*)` counts the preserved row even without a match.

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
),
sensors AS (
    SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL
)
SELECT s.sensor, COUNT(d.name) AS samples, SUM(d.value) AS total_value
FROM sensors s LEFT JOIN BIM_USAGE d
    ON d.name = s.sensor
   AND d.time >= TO_DATE('2026-01-01')
   AND d.time < TO_DATE('2026-01-02')
GROUP BY s.sensor ORDER BY s.sensor;
```

| SENSOR | SAMPLES | TOTAL_VALUE |
|---|---:|---:|
| M5 | 2 | 11 |
| M6 | 0 | NULL |

### Combine usage and alarm counts

Joining two readings directly to three alarms produces six rows. Aggregate each set by sensor first
to get usage of 11 and three alarms for M5. Alarms cover all history. To limit them, add a time filter in `alarms`.

```sql
CREATE LOG TABLE BIM_ALARM (sensor VARCHAR(80), code INTEGER);
INSERT INTO BIM_ALARM VALUES ('M5', 101);
INSERT INTO BIM_ALARM VALUES ('M5', 102);
INSERT INTO BIM_ALARM VALUES ('M5', 103);
EXEC TABLE_FLUSH(BIM_ALARM);

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
),
sensors AS (
    SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL
),
usage_by_name AS (
    SELECT s.sensor, SUM(d.value) AS total_value
    FROM sensors s JOIN BIM_USAGE d ON d.name = s.sensor
    WHERE d.time >= TO_DATE('2026-01-01') AND d.time < TO_DATE('2026-01-02')
    GROUP BY s.sensor
),
alarms AS (
    SELECT s.sensor, COUNT(*) AS alarm_count
    FROM sensors s JOIN BIM_ALARM a ON a.sensor = s.sensor
    GROUP BY s.sensor
)
SELECT u.sensor, u.total_value, a.alarm_count
FROM usage_by_name u LEFT JOIN alarms a ON u.sensor = a.sensor
ORDER BY u.sensor;
```

### Find sensors with alarms

Use `EXISTS` to test for alarms and `DISTINCT` to return M5 once. Use `NOT EXISTS` instead to return only M6.

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT DISTINCT t.sensor
FROM tree t
WHERE t.sensor IS NOT NULL
  AND EXISTS (SELECT 1 FROM BIM_ALARM a WHERE a.sensor = t.sensor)
ORDER BY t.sensor;
```

### Check models, live status and sensor registration

Select assets listed in LOOKUP and read their status from VOLATILE. A registered sensor can have
zero readings. Check TAG METADATA for registration. M6 has neither a status nor a registered name.

```sql
CREATE LOOKUP TABLE BIM_ASSET (node_id LONG PRIMARY KEY, model VARCHAR(16));
CREATE VOLATILE TABLE BIM_STATE (node_id LONG PRIMARY KEY, is_online INTEGER);
INSERT INTO BIM_ASSET VALUES (5, 'PUMP');
INSERT INTO BIM_ASSET VALUES (6, 'FAN');
INSERT INTO BIM_STATE VALUES (5, 1);

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT t.id, a.model, t.sensor, s.is_online, m.name AS registered_name
FROM tree t JOIN BIM_ASSET a ON t.id = a.node_id
LEFT JOIN BIM_STATE s ON t.id = s.node_id
LEFT JOIN BIM_USAGE METADATA m ON t.sensor = m.name
ORDER BY t.id;
```

| ID | MODEL | SENSOR | IS_ONLINE | REGISTERED_NAME |
|---:|---|---|---:|---|
| 5 | PUMP | M5 | 1 | M5 |
| 6 | FAN | M6 | NULL | NULL |

### Query names and readings in two steps

If recursive traversal works but the final TAG join raises `ERR-02362`, fetch the names first.
M5 and M6 in the second query come from the first. Bind each name in the application and skip the second query
for an empty list. Deduplicate large lists before batching. Data can change between queries.
Add the counts and sums across batches. If there are no readings, return NULL for the sum to match SQL `SUM`.

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL ORDER BY sensor;

SELECT COUNT(*), SUM(value) FROM BIM_USAGE
WHERE name IN ('M5', 'M6')
  AND time >= TO_DATE('2026-01-01')
  AND time < TO_DATE('2026-01-02');
```

### Drop the example tables

```sql
DROP TABLE BIM_STATE;
DROP TABLE BIM_ASSET;
DROP TABLE BIM_ALARM;
DROP TABLE BIM_USAGE;
DROP TABLE BIM_NODE;
```
