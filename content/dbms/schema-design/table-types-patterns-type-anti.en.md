---
type: dbms
title: Recognize a poor table choice
weight: 40
toc: true
description: Trace duplicate keys, an excessive number of tables, and settings lost on restart to the schema and correct the design.
nextstep: schema-design/patterns-modeling
aliases:
  - /dbms/data-modeling-table-design/table-types-patterns-type-anti/
  - /dbms-9.0/data-modeling-table-design/table-types-patterns-type-anti/
---

{{< dbms_since >}}

When reviewing a schema, try one more input that could expose a problem. A sensor’s first row can
fit a reference table, but the second reading from that sensor may collide with the key.

| Observed symptom | Design to check | How to correct it |
|---|---|---|
| Duplicate key from the second reading onward | [Storing history in LOOKUP](#high-frequency-lookup) | Separate TAG history from the latest-value cache |
| DDL required for every new device | [Adding a table per sensor](#per-sensor-create) | Use tag names to distinguish readings with the same unit |
| A new tag for every event | [Data characteristics and table types](#table-types-selection-type-wrong) | Check whether the same subject is observed repeatedly |
| Thresholds lost after restart | [Storing settings in VOLATILE](#storage-persistent-volatile) | Keep a persistent reference table and rebuild the cache from it |
| Treating raw readings and business updates alike | [Accumulating raw history in TRANSACTION](#time-series-storage-misuse-rdb) | Separate data for interval queries from data requiring transactions |

The design mistakes and alternative SQL are for comparison. Choose just the examples you need in
an isolated practice database where the names are available. Do not apply them directly to live tables.

<a id="high-frequency-lookup"></a>

<a id="unbounded-history-in-lookup-ref"></a>

## Unbounded history in LOOKUP {#unbounded-history-in-lookup}

### Problem {#problem}

LOOKUP works well for frequent key lookups on small reference datasets. The problem here is a growing
history of measurements. LOOKUP keeps all rows and indexes in memory, so memory use rises as you
accumulate measurements over time.

### Anti-pattern example {#anti-pattern-example}

This example demonstrates a failure on the last insert. The first reading, 25.3, is stored. The
second, 25.5, is rejected with `ERR-01418` because the key `TEMP-01` already exists. Run one statement
at a time to check each outcome.

```sql
-- Incorrect design with sensor measurements in LOOKUP
CREATE LOOKUP TABLE sensor_data_wrong (
    sensor_id  VARCHAR(64) PRIMARY KEY,
    value      DOUBLE,
    ts         DATETIME
);

-- With sensor_id as the PK, the table holds one current row per sensor.
-- Appending history with the same PK causes a conflict
INSERT INTO sensor_data_wrong VALUES ('TEMP-01', 25.3, NOW);
INSERT INTO sensor_data_wrong VALUES ('TEMP-01', 25.5, NOW);  -- Duplicate PK error
```

### Correct pattern {#correct-pattern}

Consider TAG when collection and querying focus on per-tag measurement history. LOOKUP can
assign a distinct key to each measurement, but all history still resides in memory. Add a
VOLATILE latest-value cache only when performance requires it and it is rebuildable from raw
data. If TAG latest-value queries meet the requirement, no separate cache is needed.

```sql
-- Store history in TAG
CREATE TAG TABLE sd_sensor_history (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE
);

-- Latest-value cache in VOLATILE
CREATE VOLATILE TABLE sensor_latest (
    sensor_id VARCHAR(64) PRIMARY KEY,
    value     DOUBLE,
    updated_at DATETIME
);
```

### Result {#result}

| | Anti-pattern (LOOKUP) | Correct design (TAG) |
|-|-----------------|-----------------|
| History under the same sensor key | X (the example’s sensor key identifies one row) | O (multiple measurement rows under one tag name) |
| Continuous ingestion path | Row-identifier based | Time-series Append API available |
| Time-range queries | General predicates | Tag/time-axis queries |

<a id="per-sensor-create"></a>

## One table per sensor {#one-table-per-sensor}

### Problem {#problem-2}

Creating a separate table for each sensor or tag increases DDL, privileges, and query targets
as sensor counts grow, raising operational costs.

### Anti-pattern example {#anti-pattern-example-2}

```sql
-- Incorrect design with a separate table per sensor
CREATE TAG TABLE sensor_temp_01 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
CREATE TAG TABLE sensor_temp_02 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
CREATE TAG TABLE sensor_temp_03 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
-- ... 10,000 sensors require 10,000 tables
```

### Consequences {#consequences}

| Problem | Description |
|------|------|
| Management complexity | DDL management for every table |
| Query complexity | Combining tables for cross-sensor aggregates |
| Metadata growth | Increased system catalog load |
| Adding a sensor | DDL required each time |

### Correct pattern {#correct-pattern-2}

Keep all sensor measurements together in one TAG table with the sensor name as PRIMARY KEY.

This applies to sensors sharing column structure, privileges, and retention policies.
Separate tables may be appropriate when units, schemas, access privileges, or retention
periods require independent management. Sensor count alone should not determine table separation.

```sql
-- Use one table for all temperature sensors.
CREATE TAG TABLE sd_temperature (
    name   VARCHAR(128) PRIMARY KEY,
    time   DATETIME     BASETIME,
    value  DOUBLE
);

-- Insert all sensor data into one table
INSERT INTO sd_temperature VALUES ('TEMP-01', NOW, 23.5);
INSERT INTO sd_temperature VALUES ('TEMP-02', NOW, 24.1);
INSERT INTO sd_temperature VALUES ('TEMP-10000', NOW, 22.9);
```

### Benefits {#benefits}

- Add sensors with INSERT and a new tag name. No DDL is needed.
- Simpler cross-sensor aggregation.
- Fewer objects to operate and manage.

<a id="table-types-selection-type-wrong"></a>

## Incorrect table type {#incorrect-table-type}

The following common anti-patterns select table types that do not match data characteristics.

### Anti-pattern 1 · event logs in TAG {#anti-pattern-1-event-logs-in-tag}

```sql
-- Incorrect use of TAG for event logs
CREATE TAG TABLE error_log_wrong (
    name   VARCHAR(256) PRIMARY KEY,  -- Event content becomes the tag name
    time   DATETIME     BASETIME,
    level  SHORT
);
-- A unique name per event makes the tag count grow rapidly.
```

**Recommended design** · Store events in a LOG table.

```sql
CREATE LOG TABLE error_log (
    level   SHORT,
    msg     VARCHAR(512),
    src     VARCHAR(128)
);
```

### Anti-pattern 2 · sensor readings in LOG {#anti-pattern-2-sensor-readings-in-log}

Storing sensor values in LOG is not inherently wrong. The problem below is omitting actual
measurement time when queries require per-tag measurement-time aggregates, leaving only
arrival time. LOG can suit searches on multi-field equipment events.

```sql
-- Insufficient schema when measurement time is required
CREATE LOG TABLE sensor_wrong (
    sensor_id VARCHAR(64),
    value     DOUBLE
    -- Only server arrival time is recorded automatically. Measurement time is missing.
);
```

**Recommended design** · Use a TAG table.

```sql
CREATE TAG TABLE sensor_measurements (
    name  VARCHAR(64) PRIMARY KEY,
    time  DATETIME    BASETIME,
    value DOUBLE
);
```

### Anti-pattern 3 · large histories in LOOKUP {#anti-pattern-3-large-histories-in-lookup}

```sql
-- Incorrect use of LOOKUP for order history that requires relational transactions
CREATE LOOKUP TABLE order_history_wrong (
    order_id LONG PRIMARY KEY,
    customer VARCHAR(64)
    -- Check memory for all rows/indexes and explicit transaction requirements
);
```

**Recommended design** · Use a TRANSACTION table.

```sql
CREATE TRANSACTION TABLE sd_order_state (
    order_id  LONG,
    customer  VARCHAR(64),
    item_id   INTEGER,
    amount    DOUBLE,
    status    VARCHAR(16)
);
-- UPDATE/DELETE/SELECT are all supported
UPDATE sd_order_state SET status = 'SHIPPED' WHERE order_id = 1001;
```

The preceding example creates only the table. With no order 1001, **0 rows change**. To see an
actual change, try [Update shipment status](/dbms/tables/transaction/data-input-mutation/).

LOOKUP supports an individual status change too. Here, consider TRANSACTION because order history
grows and some changes must commit together. LOOKUP loads all rows into memory and cannot participate
in explicit transactions. It is unsuitable when you need to [commit or undo](/dbms/tables/transaction/transaction/)
the order status change and parts inventory change together.

The schema above has no key or index on `order_id`, so this UPDATE scans every row. In a real design,
put a PRIMARY KEY or an index on the columns used as predicates. The selection criteria are in
[indexes and performance](/dbms/tables/transaction/index-performance/).

### Anti-pattern 4 · time series in TRANSACTION {#anti-pattern-4-time-series-in-transaction}

TRANSACTION supports time columns and an Append API, but not TAG-specific time-axis storage
or ROLLUP. Consider TAG when measurement collection and aggregation matter more than relational
changes. See
[Misusing TRANSACTION for Time Series](/dbms/schema-design/table-types-patterns-type-anti/#time-series-storage-misuse-rdb).

<a id="storage-persistent-volatile"></a>

## VOLATILE as persistent storage {#volatile-as-persistent-storage}

### Problem {#problem-3}

This pattern stores data requiring permanent retention in VOLATILE.

### Anti-pattern example {#anti-pattern-example-3}

```sql
-- Incorrect use of VOLATILE for critical settings
CREATE VOLATILE TABLE critical_config (
    key_name VARCHAR(64) PRIMARY KEY,
    value    VARCHAR(256)
);

INSERT INTO critical_config VALUES ('license_key', 'XXXX-XXXX-XXXX');
INSERT INTO critical_config VALUES ('max_connections', '1000');
-- All settings disappear on server restart.
```

### Consequences {#consequences-2}

- When the server shuts down or restarts, VOLATILE rows disappear. The table definition remains.
- A failure that terminates the server process also prevents recovery of in-memory data.
  Keeping the only source in VOLATILE therefore risks data loss.

### Correct pattern {#correct-pattern-3}

Store data requiring permanent retention in LOOKUP or TRANSACTION.

```sql
-- Store settings in a LOOKUP table
CREATE LOOKUP TABLE app_config (
    key_name VARCHAR(64) PRIMARY KEY,
    value    VARCHAR(256)
);

INSERT INTO app_config VALUES ('max_connections', '1000');
-- Data remains after server restart
```

### Appropriate VOLATILE uses {#appropriate-volatile-uses}

Use VOLATILE for data that can be recreated or discarded after restart. This includes task state
with a defined lifetime as well as query caches. Do not keep required business results only in memory.

| Suitable | Unsuitable |
|------|--------|
| Latest sensor value cache | Source transaction data |
| Real-time aggregate results | Critical configuration |
| Temporary session state | Audit logs |
| Dashboard cache | User information |

<a id="time-series-storage-misuse-rdb"></a>

## Misusing TRANSACTION for time series {#misusing-transaction-for-time-series}

### Problem {#problem-4}

This design stores continuous time series such as sensor or IoT readings in TRANSACTION tables.
If you do not need relational updates, losing the TAG-specific name and time axis and ROLLUP features
may conflict with query and operational requirements. TRANSACTION is useful when you must group
registration of readings and business changes in a single transaction.

### Anti-pattern example {#anti-pattern-example-4}

```sql
-- Here TRANSACTION is a poor fit for sensor time series.
CREATE TRANSACTION TABLE sensor_timeseries (
    sensor_id VARCHAR(64),
    ts        DATETIME,
    value     DOUBLE,
    unit      VARCHAR(16)
);
```

### Consequences {#consequences-3}

| Problem | Description |
|------|------|
| Ingestion semantics mismatch | Relational writes for values that do not require relational transactions |
| No TAG time axis | Cannot use TAG's BASETIME-based query structure |
| Different aggregation features | Cannot use TAG-specific ROLLUP |

### Correct pattern {#correct-pattern-4}

Store sensor measurements in a TAG table.

```sql
-- Use a TAG table.
CREATE TAG TABLE sensor_history (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE,
    unit   VARCHAR(16)
);

-- Bulk ingestion through high-speed Append API buffers
-- Time-based aggregation and TAG-specific optimizations available
SELECT name, DATE_TRUNC('hour', time, 1) AS hour, AVG(value), MAX(value)
FROM sensor_history
WHERE time >= NOW - 86400000000000
GROUP BY name, hour;
```

An empty `sensor_history` returns 0 rows. With data, the query groups by tag and clock hour, skipping
hours with no observations. A range from 10:30 yesterday to 10:30 today can touch up to 25 distinct
hourly buckets because both ends are partial hours. The SQL above specifies only a lower bound.
Add an upper bound to exclude observations dated in the future.

Because `time` is the `BASETIME` axis, a period predicate narrows the range read directly. If you
repeat the same query, you can build an hourly ROLLUP, but a ROLLUP is not used automatically and the
query must state `rollup()`. The details are in
[ROLLUP overview and selection criteria](/dbms/tables/rollup/overview-use-criteria/).

### When TRANSACTION is appropriate {#when-transaction-is-appropriate}

Use TRANSACTION for relational business data such as orders, stock and equipment history. If business
records require UPDATE or DELETE, choose TRANSACTION even when they have a time column. Choose
TAG when high-frequency measurements continue accumulating without updates.

## Aggregating values with different meanings {#aggregating-values-with-different-meanings}

Even when schemas match, different units or row meanings can make a combined aggregate misleading.
Averaging cumulative energy readings (kWh) does not give power (kW). The simple average of interval
averages can differ from the overall sample mean. Replacing NULL with 0 turns a failed measurement
into an apparently valid zero.

When choosing types, also record units, sample counts and quality rules. For reaggregation, retain
the statistics you need, such as sums and counts of valid values. Before removing raw data, check
the resolution future analysis will require.
