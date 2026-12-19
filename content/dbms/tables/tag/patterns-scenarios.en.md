---
type: dbms
title: Model TAG data and total building usage
weight: 90
toc: true
description: Model plant sensors, energy meters, and vehicle positions. Avoid counting a meter shared by multiple assets twice.
nextstep: cookbook/building
aliases:
  - /dbms/tag-table-usage/patterns-scenarios/
  - /dbms-9.0/tag-table-usage/patterns-scenarios/
---

{{< dbms_since >}}

If two pieces of equipment share one meter, summing their reports can produce a different total
from the building report. The [building usage exercise](#building-sensors) shows where a measurement
can count twice.

| Target | Decide first | Exercise |
|---|---|---|
| Plant sensors | Names and units for temperature and pressure | [Sensor data](#factory-sensor) |
| Electricity meter | Interval consumption or cumulative reading | [Energy monitoring](#energy-sensor) |
| Moving objects | Time and vehicle ID for each coordinate | [Vehicle tracking](#track-vehicles-and-other-moving-objects-ref) |

Run each example separately. Make sure no existing table uses the same name.

<a id="use-cases-tag"></a>

## Use cases {#use-cases}

<a id="factory-sensor"></a>

### IoT sensor data {#iot-sensor-data}

Manage readings from a variety of sensors in plants, buildings and infrastructure in one TAG table.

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

This model stores simultaneous observations from one device in separate columns. For per-metric
tags such as `.../TEMP` and `.../VIBRATION`, consider a single-value model with `name, time, value`.
When metrics have different measurement times, reflect the difference in NULLs and quality states.

<a id="energy-sensor"></a>

### Energy monitoring {#energy-monitoring}

Collect electricity, gas and water meter data by hour.

```sql
CREATE TAG TABLE energy_meter (
    meter_id  VARCHAR(64) PRIMARY KEY,
    time      DATETIME    BASETIME,
    kwh       DOUBLE,
    voltage   DOUBLE,
    current   DOUBLE
);
```

If `kwh` is cumulative, AVG(kwh) averages meter readings. For interval consumption, subtract the
readings at the two boundaries and handle resets, replacements and missing values explicitly. Distinguish
power in kW from energy in kWh and record the units in metadata or the collection rules.

<a id="track-vehicles-and-other-moving-objects-ref"></a>

### Track vehicles and other moving objects {#track-vehicles-and-other-moving-objects}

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

### Unsuitable cases {#unsuitable-cases}

- A different tag name for every record, causing rapid growth in tag count
- Frequent full-data UPDATE without tag/time limits
- Simple event logs (prefer LOG tables)

## Verify results and clean up {#verify-results-and-clean-up}

The first query returns **one row** for `F01/LINE-A/MOTOR-01` with temperature 75.3, vibration
0.15 and current 2.4. The energy and vehicle examples create only table structures. They remain
empty until you load data.

```sql
SELECT name, time, temperature, vibration, current FROM factory_sensor;
```

If you ran only some of the three examples, execute only the DROP statements for the tables you created.

```sql
DROP TABLE factory_sensor;
DROP TABLE energy_meter;
DROP TABLE vehicle_track;
```

## Follow a building’s equipment hierarchy to aggregate sensor readings {#building-sensors}

{{< dbms_since "v9.0.0" >}}

What was building 4’s daily usage? Equipment units 5 and 7 share meter M5. Simply summing their
usage counts M5 twice. Use `IN` to select sensors for the whole building. For equipment-level reports,
use `JOIN` to associate the measurements with each unit.

Run these statements in order in an empty Standard Edition practice schema. The [building usage exercise](/dbms/cookbook/building/)
also uses `BIM_NODE` and `BIM_USAGE`. If tables with those names already exist, start in another
practice environment or verify that they came from your own previous exercise. The five tables
removed in the final step belong to this example.

[Download the complete SQL example](/assets/dbms-9.0/building-sensors.sql)

{{< dbms-lab "hierarchy" "Compare totals for a building and each equipment unit" >}}

Change the **Combine by** selection above. M5’s two readings total 11, which appears once for unit
5 and again for unit 7. Adding those two rows produces 22, more than the building actually used.
To include M6, which has no readings, choose `DISTINCT, then LEFT JOIN`. The [building aggregation exercise](/dbms/cookbook/building/)
walks through the same issue.

### Set up the hierarchy and readings {#set-up-the-hierarchy-and-readings}

In BIM_NODE, `parent_id` identifies the parent. Floor 40 and unit 7 are directly under building 4.
Units 5 and 6 are on floor 40. M6 has no readings yet, and M9 is outside building 4.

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

### Calculate the building total {#calculate-the-building-total}

Building and floor nodes have no sensor names. Traverse them to reach their children before excluding `NULL`.
Query from midnight on January 1 up to but excluding midnight the next day to avoid counting readings
at the date boundary twice.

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

### Show usage by equipment unit {#show-usage-by-equipment-unit}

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

### Include sensors without readings {#include-sensors-without-readings}

In a subsequent CTE, apply `DISTINCT` to names only. Keep the time predicate in the ON clause of
the `LEFT JOIN` to retain M6. Moving it to WHERE removes M6. Since `COUNT(*)` counts a row even
when there is no match, use `COUNT(d.name)` to count observations.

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

### Combine usage and alarm counts {#combine-usage-and-alarm-counts}

Joining 2 readings directly to 3 alarms produces 6 rows. Aggregate by sensor first to get M5 usage
of 11 and 3 alarms. The alarm count covers all history. To limit it to a period, add a time condition
to `alarms` too.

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

### Find sensors with alarms {#find-sensors-with-alarms}

Use `EXISTS` to check for alarms and `DISTINCT` to display M5 only once. Switching to `NOT EXISTS`
leaves only M6, which has no alarms.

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

### Check models, live status and sensor registration {#check-models-live-status-and-sensor-registration}

Select only equipment registered in LOOKUP, then read its status from VOLATILE. A sensor can be
registered even when it has 0 readings. Check TAG METADATA to verify registration. Both the status
and registered name for M6 are NULL.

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

### Retrieve the sensor list and readings in two steps {#retrieve-the-sensor-list-and-readings-in-two-steps}

If recursive traversal works but the final TAG join raises `ERR-02362`, retrieve the sensor names
first. M5 and M6 in the second query come from the first result. Bind the names in your application
and skip the second query for an empty list. If there are many names, deduplicate and query them
in batches. Data can change between queries. Add the counts and sums across batches separately.
If there are no readings at all, return NULL for the total, as SQL `SUM` does.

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

### Drop the example tables {#drop-the-example-tables}

```sql
DROP TABLE BIM_STATE;
DROP TABLE BIM_ASSET;
DROP TABLE BIM_ALARM;
DROP TABLE BIM_USAGE;
DROP TABLE BIM_NODE;
```
