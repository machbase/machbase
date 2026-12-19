---
type: dbms
title: Model readings, alarms, and work status
weight: 50
toc: true
description: Compare designs for time and distance, source and cache, and current and historical attributes.
nextstep: tables
aliases:
  - /dbms/data-modeling-table-design/patterns-modeling/
  - /dbms-9.0/data-modeling-table-design/patterns-modeling/
---

{{< dbms_since >}}

Start with the question you want to answer and decide which point in time the data must reflect.
For example, after equipment moves, today’s location cannot tell you where last month’s shutdown occurred.

| Operational question | Design example |
|---|---|
| How does a 1-hour average differ from actual consumption? | [Time axis and metering units](#time-axis-modeling) |
| What if the same pipe location is inspected repeatedly? | [Distance axis and inspection runs](#distance-axis-modeling) |
| How do I update the display quickly and recover after a restart? | [Current-state cache](#state-cache-status-modeling) · [Persistent data and temporary state](#persistent-temporary) |
| How can I see the conditions when an alarm occurred? | [Events and logs](#event-log-modeling-logs) · [Reference data](#reference-master-modeling) |
| Should I add a new row or modify the existing one? | [INSERT and UPDATE](#insert-update) |
| How can I link the original readings to the equipment register? | [JOIN and metadata](#join-metadata-design) · [Combining tables](#table-types-patterns-combined-type) |

Each section presents a different model. Run the examples separately in a dedicated practice database
after checking that the objects do not already exist. Creating a schema alone does not automate
collection, aggregation or cache updates. Decide when an application or scheduler should refresh
data and how to retry after failures.

| Example | Result if you run it immediately |
|---|---|
| Meter, pipe and alarm schemas | These illustrate input structures. Without sample inserts, the filtered queries and interval aggregates below return 0 rows. |
| State cache and code table | Insert `DEV-01` and check its status code, English label and display color. |
| Aggregate cache | Populate the source first to produce aggregates. Run either the regular refresh or restart recovery as appropriate. |

For exercises that cover insertion through results, see [Calculate electricity consumption](/dbms/cookbook/energy-total/), [Query by distance](/dbms/tables/tag/query-analysis/#tag-query-distance)
and [Application logs](/dbms/tables/log/patterns-scenarios/).

<a id="time-axis-modeling"></a>

## Time-axis modeling {#time-axis-modeling-2}

First check whether the meter reports a **cumulative reading** that keeps increasing or **consumption per interval**.
If a cumulative reading rises from 100 to 105 with no meter change or reset, consumption is 5.
If consecutive intervals used 100 and 105, total consumption is 205.

This pattern uses time as the primary axis and suits sensor measurements, energy monitoring,
and environmental data.

One row represents one reading from one meter. Set `time` to the measurement time, keeping it distinct
from reception time. Record whether `kwh` represents a cumulative reading or interval consumption
in the collection rules. This schema assumes that voltage and current are part of the same observation.
If sampling rates or times differ, store separate series or define a missing-value policy.

### Basic TAG table design {#basic-tag-table-design}

```sql
CREATE TAG TABLE power_meter (
    meter_id  VARCHAR(32) PRIMARY KEY,
    time      DATETIME    BASETIME,
    kwh       DOUBLE,
    voltage   DOUBLE,
    current   DOUBLE
) METADATA (
    location  VARCHAR(64),
    phase     SHORT,
    rating_kw DOUBLE
);
```

### Time-range aggregation {#time-range-aggregation}

```sql
-- Hourly mean and maximum meter readings over the last 24 hours
SELECT meter_id,
       DATE_TRUNC('hour', time, 1) AS hour,
       AVG(kwh) AS avg_kwh,
       MAX(kwh) AS peak_kwh
FROM power_meter
WHERE time >= NOW - 86400000000000
GROUP BY meter_id, hour
ORDER BY meter_id, hour;
```

This condition sets only a **lower bound** of 24 hours ago. Add an upper bound using the same reference
time to exclude rows accidentally dated in the future. The query returns the average and maximum
for each hour with observations.

When `kwh` stores cumulative energy, AVG(kwh) gives the average meter reading. To calculate hourly
consumption, subtract the readings at the boundaries and account for resets, meter replacements
and counter rollover. Make the difference between power (kW) and energy (kWh) clear in column names and units.

### Store data at several resolutions {#store-data-at-several-resolutions}

Store high-resolution raw data and lower-resolution aggregates in separate tables.

```sql
-- Raw data (second-level resolution)
CREATE TAG TABLE power_raw (
    meter_id VARCHAR(32) PRIMARY KEY,
    time     DATETIME    BASETIME,
    kwh      DOUBLE
);

-- Cache one-minute aggregates in VOLATILE or a separate TAG table.
CREATE VOLATILE TABLE power_1min (
    key_id   VARCHAR(80) PRIMARY KEY,
    meter_id VARCHAR(32),
    ts       DATETIME,
    avg_kwh  DOUBLE,
    max_kwh  DOUBLE
);
```

This DDL creates storage only. The application must assign `key_id` values in `power_1min` that
uniquely identify each meter and interval, then populate aggregates. VOLATILE results disappear
on restart, so do not use it for long-term aggregate retention. Keep statistics needed after
raw-data deletion in persistent TAG tables or supported ROLLUPs, and check each retention policy.

### Time zone handling {#time-zone-handling}

DATETIME represents an instant. The connection time zone affects string input and output. Set the
client time zone to display Korean local time. Adding 9 hours to the stored value moves the instant
itself 9 hours later. Use the time zone setting for display conversion.

```sql
-- Check the client time zone, then query the original timestamp
SELECT meter_id,
       time,
       kwh
FROM power_meter
WHERE meter_id = 'MTR-001'
  AND time >= '2024-01-01 00:00:00';
```

If input and connection time zones differ, align them before ingestion. For a JDBC `TIMEZONE`
example, see [JDBC Connections](/dbms/connect/jdbc/).

<a id="distance-axis-modeling"></a>

## Distance-axis modeling {#distance-axis-modeling-2}

This pattern uses distance or position as the primary axis and suits pipeline inspection,
road sensors, and laser scans.

A distance axis has different semantics from a time axis. Time-only ROLLUP and Retention rules
cannot be applied directly. If you repeatedly inspect a pipe, relying only on `pipe_id` may mix
several runs. Use a run ID or define when to separate tables. The following example assumes one
run on one pipe, with distance in m and thickness in mm.

### Basic pattern {#basic-pattern}

```sql
CREATE TAG TABLE pipeline_thickness (
    pipe_id   VARCHAR(32) PRIMARY KEY,
    distance  DOUBLE      BASEDISTANCE,    -- Distance in meters
    thickness DOUBLE,
    temp      DOUBLE
);
```

### Query a range {#query-a-range}

```sql
-- Query the 0–50 m range by pipe ID
SELECT pipe_id, distance, thickness
FROM pipeline_thickness
WHERE pipe_id = 'PIPE-A'
  AND distance BETWEEN 0.0 AND 50.0
ORDER BY distance;

-- Find sections below the threshold.
SELECT pipe_id, distance, thickness
FROM pipeline_thickness
WHERE pipe_id = 'PIPE-A'
  AND thickness < 8.0   -- Thickness below 8 mm
ORDER BY distance;
```

The first query includes both positions 0 m and 50 m. The second selects only points **thinner than 8 mm**.
It excludes a thickness of exactly 8 mm but includes qualifying thin spots beyond 50 m because
it has no position filter.

These predicates work differently. In the first, `distance` is the axis declared with `BASEDISTANCE`,
so specifying an interval restricts the scan range. In the second, `thickness` is a regular value
column. The reader scans the pipe’s distance range and then filters by value.

When looking for thin spots, combine the threshold with a distance range to reduce the scan.

### Distance-based aggregation {#distance-based-aggregation}

```sql
-- Average thickness for each 10 m segment
SELECT pipe_id,
       FLOOR(distance / 10.0) * 10 AS segment_start,
       AVG(thickness) AS avg_thickness,
       MIN(thickness) AS min_thickness
FROM pipeline_thickness
WHERE pipe_id = 'PIPE-A'
GROUP BY pipe_id, FLOOR(distance / 10.0) * 10
ORDER BY segment_start;
```

`FLOOR(distance / 10.0) * 10` rounds distances down in 10 m increments to interval starts such
as `0`, `10` and `20`. The 9.9 m point belongs to the 0 m interval, and exactly 10 m to the 10
m interval. If only 0 m and 50 m have readings, only those two rows appear. Empty intervals in
between are not filled automatically.

Always check the minimum with the average. A single thin spot within 10 m may leave the average
within limits but still appear in `min_thickness`.

Time-based ROLLUP is unavailable on a distance axis, so each query computes this aggregate again.
For frequently requested interval statistics, consider saving the results in a separate table.

### Combine time and distance {#combine-time-and-distance}

To manage inspection time and position together, add a distance column to a time-axis TAG table.

```sql
-- Store a time axis with position information
CREATE TAG TABLE inspection_data (
    inspector  VARCHAR(64) PRIMARY KEY,
    time       DATETIME    BASETIME,
    distance   DOUBLE,      -- Store position in a regular column outside the axis
    thickness  DOUBLE,
    defect     SHORT
);

-- Query a specific date and distance range
SELECT inspector, time, distance, thickness
FROM inspection_data
WHERE inspector = 'INSPECTOR-01'
  AND time BETWEEN '2024-01-01' AND '2024-01-02'
  AND distance BETWEEN 100.0 AND 200.0
ORDER BY time;
```

Since `BETWEEN` includes both ends, an observation at midnight on January 2 also matches. For January
1 alone, include midnight at the start of the 1st and exclude midnight at the start of the 2nd.

Here, `time` is the axis and `distance` is a regular column. The distance column has the same name
as in `pipeline_thickness` above, but serves a different role. The distance predicate filters rows
already scanned by time and cannot narrow the scan range itself.

Choose an axis based on whether most queries ask “when?” or “where?”. If both are common, consider
separate tables for those purposes.

<a id="state-cache-status-modeling"></a>

<a id="model-state-and-cache-data-ref"></a>

## Model state and cache data {#model-state-and-cache-data}

This cache pattern supports real-time queries of current device or sensor state.

### Latest-state cache {#latest-state-cache}

Cache each device's current state in a VOLATILE table.

```sql
-- State cache (VOLATILE)
CREATE VOLATILE TABLE device_status (
    device_id  VARCHAR(64) PRIMARY KEY,
    status     VARCHAR(16),
    value      DOUBLE,
    updated_at DATETIME
);

-- State history (TAG or LOG)
CREATE TAG TABLE device_status_history (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE,
    status VARCHAR(16)
);
```

### State update flow {#state-update-flow}

The SQL below updates the history and cache separately. These writes do not share a transaction,
and the `NOW` evaluated by each statement can differ. For actual collection, determine the measurement
time once and pass it to both paths. In your application, define event ordering and concurrent
update handling to prevent late readings from overwriting newer cached values.

```sql
-- When a new reading arrives
-- 1. Store history in TAG
INSERT INTO device_status_history VALUES ('DEV-01', NOW, 78.5, 'WARNING');

-- 2. Update the VOLATILE cache (ON DUPLICATE KEY UPDATE)
INSERT INTO device_status VALUES ('DEV-01', 'WARNING', 78.5, NOW)
ON DUPLICATE KEY UPDATE SET status = 'WARNING', value = 78.5, updated_at = NOW;
```

### Dashboard queries {#dashboard-queries}

```sql
-- All devices currently in ALARM or WARNING
SELECT device_id, status, value, updated_at
FROM device_status
WHERE status IN ('ALARM', 'WARNING')
ORDER BY updated_at DESC;

-- Latest state of a specific device
SELECT device_id, status, value, updated_at
FROM device_status
WHERE device_id = 'DEV-01';
```

Both queries return one row for `DEV-01` with status `WARNING` and a reading of 78.5.

The `device_status` table has one row per device because `device_id` is the PRIMARY KEY. The first
query lists devices currently in ALARM or WARNING. The second returns the single current state
for one device. Both show **current values** only.

A device that has never reported an update has no row. Display “No data received” separately on
the dashboard. The absence of a row does not indicate normal operation.

### State definition reference {#state-definition-reference}

Manage the meaning of state codes in LOOKUP.

```sql
CREATE LOOKUP TABLE status_definition (
    code    VARCHAR(16) PRIMARY KEY,
    label   VARCHAR(64),
    color   VARCHAR(16),
    severity SHORT
);

INSERT INTO status_definition VALUES ('NORMAL', 'Normal', 'green', 0);
INSERT INTO status_definition VALUES ('WARNING', 'Warning', 'yellow', 1);
INSERT INTO status_definition VALUES ('ALARM', 'Alarm', 'red', 2);

-- Query with JOIN
SELECT d.device_id, s.label, s.color, d.value
FROM device_status d
JOIN status_definition s ON d.status = s.code
ORDER BY s.severity DESC;
```

For the earlier `DEV-01`, the result is `Warning`, `yellow` and `78.5`. When several devices are
displayed, they appear in descending order of severity.

Devices with a code missing from `status_definition` **drop out of this result**. When adding a
new state code, update the definition table as well. To make missing definitions visible, use `LEFT OUTER JOIN`
and retain rows whose codes have no match.

<a id="event-log-modeling-logs"></a>

<a id="event-and-log-modeling-ref"></a>

## Event and log modeling {#event-and-log-modeling}

Use LOG tables to model system events, alarms, and audit logs.

### Hierarchical event model {#hierarchical-event-model}

```sql
-- Alarm event LOG table
CREATE LOG TABLE alarm_event (
    severity    SHORT,          -- 1=INFO, 2=WARN, 3=ERROR, 4=CRITICAL
    category    VARCHAR(32),    -- Category
    source      VARCHAR(64),    -- Event source
    message     VARCHAR(512),
    src_ip      IPV4            -- Source IP, if available
);

-- System audit LOG table
CREATE LOG TABLE audit_log (
    user_id    VARCHAR(64),
    action     VARCHAR(32),    -- INSERT, UPDATE, DELETE, LOGIN, etc.
    target     VARCHAR(128),   -- Target table/resource
    detail     TEXT,           -- Details for full-text search
    result     VARCHAR(8)      -- SUCCESS, FAILURE
);

CREATE INDEX idx_audit_detail ON audit_log(detail) INDEX_TYPE KEYWORD;
```

### Alarm aggregation {#alarm-aggregation}

```sql
-- Count alarms by severity in the last hour.
SELECT severity, COUNT(*) AS cnt
FROM alarm_event
WHERE _arrival_time >= NOW - 3600000000000
GROUP BY severity
ORDER BY severity DESC;

-- Alarm summary by source over the last 24 hours
SELECT source, COUNT(*) AS total,
       SUM(CASE WHEN severity = 4 THEN 1 ELSE 0 END) AS critical_cnt
FROM alarm_event
WHERE _arrival_time >= NOW - 86400000000000
GROUP BY source
ORDER BY total DESC;
```

Both queries specify the period with `_arrival_time`. The unit is nanoseconds, so `3600000000000`
represents 1 hour and `86400000000000` represents 24 hours.

The first query counts events by severity. The second returns the total and the CRITICAL (`severity = 4`)
count by source. Counting with `CASE` produces both values in a single scan.

`_arrival_time` is the LOG arrival time. If you omit it, Machbase uses server time. When arrival
times go backward, the setting determines whether Machbase adjusts the time or rejects the input.
Add a separate column for the event time recorded on the device. See the [_arrival_time model](/dbms/tables/log/arrival-time-model/)
for the differences.

### Log level filtering {#log-level-filtering}

```sql
-- ERROR or higher over the last 10 minutes
SELECT _arrival_time, source, message
FROM alarm_event
WHERE severity >= 3
  AND _arrival_time >= NOW - 600000000000
ORDER BY _arrival_time DESC
LIMIT 100;
```

As the schema comments indicate, `severity >= 3` selects ERROR and CRITICAL. The query returns
up to 100 rows from the last 10 minutes (`600000000000` nanoseconds), newest first.

Because `LIMIT` applies after sorting, the result contains the 100 most recent rows. To count all
rows in the period, run a separate `COUNT(*)` with the same conditions.

### Full-text search {#full-text-search}

```sql
-- Audit logs containing a keyword
SELECT _arrival_time, user_id, action, target
FROM audit_log
WHERE detail SEARCH 'password'
  AND _arrival_time >= NOW - 86400000000000;
```

This query requires the `idx_audit_detail` KEYWORD index created above. A query using `SEARCH`
on an unindexed column is rejected.

`SEARCH` matches indexed **words**. A search for `'password'` therefore misses `mypassword` and `passwords`.
To find a substring, use `LIKE` and account for the fact that it cannot use the KEYWORD index.
See [Full-text search and KEYWORD indexes](/dbms/tables/log/text-search-keyword-index/).

<a id="reference-master-modeling"></a>

<a id="reference-and-master-data-modeling-ref"></a>

## Reference and master data modeling {#reference-and-master-data-modeling}

Use LOOKUP for reference data such as code tables, equipment master data, and user information.

Keeping just identifiers in history avoids repeating names and locations in every row. If you update
a location in the current master table, a join to past events will show that new location too.
For the original production line at event time, store those attributes with the event or maintain
a separate history with effective periods. The hierarchy below has no automatic foreign key checks.
Have the application validate plant and line codes.

### Hierarchical code system {#hierarchical-code-system}

```sql
-- Main category codes
CREATE LOOKUP TABLE category_main (
    code  VARCHAR(8)  PRIMARY KEY,
    label VARCHAR(64)
);

-- Subcategory codes (reference main category)
CREATE LOOKUP TABLE category_sub (
    code      VARCHAR(16) PRIMARY KEY,
    main_code VARCHAR(8),
    label     VARCHAR(64)
);

CREATE INDEX idx_sub_main ON category_sub(main_code);
```

### Equipment master hierarchy {#equipment-master-hierarchy}

```sql
-- Factory master
CREATE LOOKUP TABLE factory (
    factory_id VARCHAR(16) PRIMARY KEY,
    name       VARCHAR(64),
    location   VARCHAR(128)
);

-- Production line master (references factory)
CREATE LOOKUP TABLE production_line (
    line_id    VARCHAR(16) PRIMARY KEY,
    factory_id VARCHAR(16),
    name       VARCHAR(64)
);

-- Equipment master (references production line)
CREATE LOOKUP TABLE equipment (
    equip_id   VARCHAR(32) PRIMARY KEY,
    line_id    VARCHAR(16),
    equip_name VARCHAR(128),
    equip_type VARCHAR(32),
    install_dt DATETIME
);

CREATE INDEX idx_equip_line ON equipment(line_id);
CREATE INDEX idx_equip_type ON equipment(equip_type);
```

### Master data joins {#master-data-joins}

Store equipment IDs in the measurement table. Store attributes such as plant, line and equipment
name once in a LOOKUP table. First restrict the time range in the measurement table, then join
the LOOKUP table on equipment ID. For join syntax and reading execution plans, see [JOIN and subqueries](/dbms/tables/tag/query-analysis/).

<a id="persistent-temporary"></a>

<a id="combine-persistent-and-temporary-data-ref"></a>

## Combine persistent and temporary data {#combine-persistent-and-temporary-data}

Keep the source data in a persistent table (TAG, LOG, TRANSACTION or LOOKUP) and maintain a query
cache in VOLATILE. Do not assume that both writes share one transaction. Plan for cache lag and
for rebuilding after a failure.

<a id="sensor-cache-create"></a>

### Raw data and aggregate cache {#raw-data-and-aggregate-cache}

Store raw data in a persistent table and aggregate results in VOLATILE.

```sql
-- Raw data (persistent TAG)
CREATE TAG TABLE sensor_data (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE
);

-- Aggregate cache (temporary VOLATILE)
CREATE VOLATILE TABLE sensor_recent_avg (
    key_id    VARCHAR(64) PRIMARY KEY,
    sensor_id VARCHAR(64),
    base_ts   DATETIME,
    avg_val   DOUBLE,
    max_val   DOUBLE,
    cnt       LONG
);
```

<a id="sensor-cache-update"></a>

### Cache refresh {#cache-refresh}

One cache row represents one sensor’s statistics over the most recent 2 hours. `base_ts` records
the latest measurement included in the aggregate, independently of the window endpoint. Use the
same range definition each time. When comparing results for an exact instant, choose one reference
time for the run. The example excludes future readings. For comparisons, supply the same fixed
time in place of each SQL query’s `NOW` and calculate both bounds from it.

{{< callout type="warning" >}}
The following `DELETE` clears the entire practice cache. If `sensor_data` has no observations from
the past two hours, the subsequent insert affects 0 rows and the display query returns 0 rows.
Check the source sensor names and measurement times first.
{{< /callout >}}

```sql
-- Refresh the aggregates once per hour.
DELETE FROM sensor_recent_avg;

INSERT INTO sensor_recent_avg
SELECT name AS key_id,
       name,
       MAX(time) AS base_ts,
       AVG(value),
       MAX(value),
       COUNT(*)
FROM sensor_data
WHERE time >= NOW - 3600000000000 * 2  -- Recalculate the last two hours.
  AND time <= NOW
GROUP BY name;
```

Do not append `ON DUPLICATE KEY UPDATE` to `INSERT ... SELECT`. Rebuild the cache by
deleting its contents and loading it again.

Between deletion and reload, other queries may see an empty or partially populated cache.
Define application behavior during refresh, retries after failure, and fallback to raw-data
queries. If a consistently complete result is required, consider a separate switchover or
transaction model that provides it.

### Optimize dashboard queries {#optimize-dashboard-queries}

```sql
-- Query the stored cache (the application handles fallback to raw data)
SELECT sensor_id, base_ts, avg_val, max_val
FROM sensor_recent_avg
WHERE base_ts >= NOW - 3600000000000 * 2
  AND base_ts <= NOW
ORDER BY sensor_id, base_ts;
```

This predicate shows cached rows whose latest measurement falls in the last 2 hours. It does not
recompute an existing average relative to the query time. Set the cache refresh interval to keep
the aggregate current.

### Failure recovery {#failure-recovery}

After a server restart, `sensor_recent_avg` retains its table definition and loses only its rows.
Run [table creation](#sensor-cache-create) only on initial installation. Reusing the name causes `ERR-02024`.
You do not need to restart the server for this section.

Use the SQL below after a restart **only when the cache is empty and the source still has the past 2 hours of data**.
Skip it if you have already performed the [normal refresh](#sensor-cache-update). Inserting the
same sensor again conflicts with the primary key.

```sql
-- Reload the last two hours of source statistics into the empty cache.
INSERT INTO sensor_recent_avg
SELECT name,
       name, MAX(time), AVG(value), MAX(value), COUNT(*)
FROM sensor_data
WHERE time >= NOW - 3600000000000 * 2  -- Use the same two-hour period as for routine updates.
  AND time <= NOW
GROUP BY name;
```

After recovery, compare per-sensor counts, averages, and latest timestamps with raw-data
aggregates at the same reference time. `cnt` includes rows with NULL measurements. Store
`COUNT(value)` separately if the sample count used for the average is needed.

<a id="insert-update"></a>

<a id="insert-and-update-patterns-ref"></a>

## INSERT and UPDATE patterns {#insert-and-update-patterns}

Decide which values can change as part of the data model. For the DML rules of each table type,
see [Data change policy](/dbms/schema-design/alter-data-mutation-policy/). To choose between
INSERT, Append and file input, see [Ingestion and export](/dbms/connect/data-input-load-export/).

<a id="join-metadata-design"></a>

<a id="join-and-metadata-design-ref"></a>

## JOIN and metadata design {#join-and-metadata-design}

Apply these principles when combining table types.

Define the join relationship first. Verify whether each sensor code matches exactly one master
row and whether codes repeat across plants. If one source row matches several reference rows, the
result grows and aggregates such as SUM can double count. Align the identifiers’ scope and types
as well as their names.

1. Review join order using the original row counts, counts after filtering and the execution plan together.
2. Match JOIN column types and check supported index usage.
3. Reduce joined rows with explicit time ranges and business predicates in WHERE.
4. For queries that include TAG attributes, consider METADATA instead of separate LOOKUP tables.

For reproducible join examples, see [TAG Queries and Analysis](/dbms/tables/tag/query-analysis/)
and [LOOKUP Queries and Analysis](/dbms/tables/lookup/query-analysis/).

<a id="table-types-patterns-combined-type"></a>

## Combined table types {#combined-table-types}

These common designs combine multiple table types in production systems.

### Manufacturing equipment monitoring {#manufacturing-equipment-monitoring}

Measurements accumulate continuously. Alarms are appended. Equipment details change occasionally.
Current values need fast retrieval. Assign separate table types to these four workloads.

```text
┌───────────────────────────────────────────────────────────────┐
│                     Equipment monitoring                      │
├─────────────────────┬────────────────────┬────────────────────┤
│ TAG                 │ LOG                │ LOOKUP             │
│ sensor_data         │ alarm_event        │ equipment_master   │
│ Reading history     │ Alarm events       │ Equipment records  │
├─────────────────────┴────────────────────┴────────────────────┤
│ VOLATILE                                                      │
│ sensor_latest (latest readings)                               │
└───────────────────────────────────────────────────────────────┘
```

Keep `sensor_latest` in VOLATILE because you can rebuild it from `sensor_data`. The table is empty
after a server restart, so include a startup procedure to refill the cache.

<a id="logistics-and-order-management-standard-edition-ref"></a>

### Logistics and order management (Standard Edition) {#logistics-and-order-management-standard-edition}

Use TRANSACTION for orders because their status changes and related changes must commit together.
Store delivery events in LOG because you keep them as recorded. Use LOOKUP for product details
that you query repeatedly.

```text
┌───────────────────────────────────────────────────────────────┐
│                     Logistics management                      │
├─────────────────────┬────────────────────┬────────────────────┤
│ TRANSACTION         │ LOG                │ LOOKUP             │
│ orders              │ delivery_log       │ product_master     │
│ Order management    │ Delivery events    │ Product reference  │
│ UPDATE/DELETE       │                    │                    │
├─────────────────────┴────────────────────┴────────────────────┤
│ VOLATILE                                                      │
│ order_status_cache (current status)                           │
└───────────────────────────────────────────────────────────────┘
```

TRANSACTION is Standard Edition only, so this combination cannot be used as it is in Cluster Edition.
The alternatives are in
[table type selection](/dbms/schema-design/table-types-selection-type/#selection-decision).

### Pattern summary {#pattern-summary}

| Role | Recommended type | Reason |
|------|---------|------|
| High-frequency measurement history | TAG | Repeated observations of one tag, interval aggregates |
| Event and alarm logs | LOG | Append-only events with automatic arrival times |
| Relational business data (UPDATE/DELETE) | TRANSACTION | SELECT/INSERT/UPDATE/DELETE all supported |
| Reference and code data | LOOKUP | Persistent storage with PK lookup and UPDATE/DELETE by general predicates |
| Real-time state cache | VOLATILE | Updates by key and reloads from the source |

---

### Related pages {#related-pages}

- [SELECT GROUP BY and Aggregation](/dbms/sql/syntax/select-syntax/)
- [Operations and Configuration](/dbms/operations/admin/)
