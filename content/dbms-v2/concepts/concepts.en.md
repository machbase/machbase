---
type: dbms-v2
title: One row and two timestamps
weight: 10
toc: true
original: /dbms/core-concepts/concepts/
description: A sensor reading and the current connection status represent different facts, even for the same sensor. Compare them by name, time, and unit.
---

{{< dbms_since >}}

## When readings arrive out of order {#when-readings-arrive-out-of-order}

| Device time | Server arrival | Temperature | Interpretation |
|---|---|---:|---|
| 10:00:00 | 10:00:01 | 31 | First reading |
| 10:00:20 | 10:00:21 | 34 | Last reading taken by the device |
| 10:00:10 | 10:00:25 | 35 | Received last because of a delay in transmission |

The latest device temperature is 34°C. The **last message to arrive** says 35°C. Use the device time to analyze temperature trends and compare the two times to measure transmission delay. If the application supports retries, keep the source sequence number alongside the timestamps.

<a id="time-series"></a>

## Understanding Time-Series Data {#understanding-time-series-data}

Time-series data records observations or events over time. Examples include temperature measurements, trade histories, and service errors. Records may be collected at fixed intervals or only when events occur. Storage order is not guaranteed to match event order.

### What a row means and how to identify it {#what-a-row-means-and-how-to-identify-it}

If a temperature record means one reading from one sensor at a particular time, store the sensor ID, time, and value. The ID identifies the source and the timestamp establishes the order of its readings.

Multiple sensors can report at the same time, so a timestamp alone cannot uniquely identify a row. Retransmission can also repeat a reading for the same sensor and timestamp. Decide whether to allow duplicates, remove them, or introduce a separate event identifier. A TAG `PRIMARY KEY` identifies a tag; it does not require every measurement row to have a unique name as a relational row key would. See [TAG Table Operations](/dbms-v2/tables/tag/operations-lifecycle/) for duplicate handling.

### Values, Units, and Quality {#values-units-and-quality}

A number alone cannot tell you its unit or meaning. A reading of `23.5` might be a temperature, pressure, or voltage. Keep the unit and measurement location in tag metadata or reference data so the meaning of a series stays consistent.

Distinguish `NULL` from `0`. A device can measure zero or fail to produce a value. Record quality or status in a separate column if necessary. A gap in collection can also mean there is no row, which differs from an existing row with a NULL value.

Aggregates such as `AVG` usually exclude NULLs. Filling every missing value with zero or combining inconsistent units changes the analysis. See the [function reference](/dbms-v2/sql/functions/functions-full/) for each aggregate’s NULL handling.

### Time-Series Workload Characteristics {#time-series-workload-characteristics}

Many time-series systems continuously add rows and query time ranges for particular targets. They may combine monitoring of current values with analysis over long periods. These patterns motivate append-oriented ingestion, range queries, and ROLLUP.

Historical data is not necessarily immutable, however. Incorrect equipment clocks, sensor calibration, or duplicate collection may require corrections. Some workloads read older data more often than recent data. Design around measured ingestion, query, and correction patterns.

### Table-Type Roles {#table-type-roles}

| Table type | Conceptual role |
|---|---|
| TAG | A history of measurements by tag name and one axis, time or distance |
| LOG | Events and logs that continuously accumulate new records |
| TRANSACTION | Business data requiring transactions and row-level changes |
| LOOKUP | Persistent reference data loaded into memory |
| VOLATILE | Shared in-memory state that can be recreated after a restart |

Separating history from reference data reduces repetition of equipment names or locations in every measurement row. However, joining historical records to current reference data also shows current names or locations. If you need information as it was when an event occurred, store it with the event or design a separate history of reference-data changes.

<a id="differences-rdbms"></a>

### Relational Business Models and Time-Series Models {#relational-business-models-and-time-series-models}

Relational and time-series models are not mutually exclusive. A relational DBMS can store time series and use indexes, partitions, and aggregates. Machbase also provides tables, SQL, joins, and relational changes. Compare the main workload rather than the product names.

| Perspective | Relational business-data example | Time-series history example |
|---|---|---|
| One row represents | Current state of one order | A sensor reading or an event |
| Change pattern | Update or delete a row found by key | Add records and correct or remove relevant ranges |
| Query pattern | Key lookups, condition searches, and joins of business tables | Target and time-range queries, trends, and interval statistics |
| Consistency requirements | Commit or cancel several changes together | Manage missing, duplicate, or delayed input and when it becomes queryable |
| Retention design | Business lifecycle and change history | Raw-data resolution, aggregation intervals, and retention periods |

Do not apply the storage and ingestion characteristics of LOG and TAG unchanged to TRANSACTION, LOOKUP, or VOLATILE. For the final choice, see [Table Type Selection](/dbms-v2/schema-design/table-types-selection-type/) and [Data Mutation Policy](/dbms-v2/schema-design/alter-data-mutation-policy/).

<a id="write-oriented-append-only"></a>

## Write-Oriented Workloads and the Append-Only Model {#write-oriented-workloads-and-the-append-only-model}

Appending adds a new row instead of overwriting an existing value. For example, recording a new event when equipment changes from `RUNNING` to `STOPPED` preserves both the previous state and the transition time. You can also maintain separate tables for direct access to current state and for its history of changes.

### Table Types and Change Models {#table-types-and-change-models}

LOG is an append-oriented history table and does not support general row `UPDATE`. TAG adds measurement history and can correct DATA values within supported conditions and Edition limits. This differs from a general row update that can arbitrarily change tag names or the time axis.

TRANSACTION provides relational DML and explicit transactions. LOOKUP and VOLATILE support reference-data or state changes. Check [Data Mutation Policy](/dbms-v2/schema-design/alter-data-mutation-policy/) rather than assuming that every table type supports the same operations.

Append-oriented design can help reduce contention between repeated input and arbitrary updates to historical rows. It does not eliminate all internal synchronization or recovery work. A storage structure alone does not guarantee lock-free execution or a particular throughput.

### SQL Input and SDK Append {#sql-input-and-sdk-append}

SQL `INSERT` submits values through a SQL statement and reports its execution result. SDK Append is an ingestion API for sending multiple rows during continuous collection. Follow the SDK's contract for buffering, transmission, error checks, and closing resources.

Putting data into an application buffer, having the server process it, and reaching a point from which it can be recovered after a failure are different events. Append operations on LOG and TAG are not rolled back by `ROLLBACK` in an explicit TRANSACTION-table transaction. For Append into TRANSACTION tables, check your SDK's transaction participation and error-handling contract. See [Data Input and Export](/dbms-v2/connect/data-input-load-export/) for completion checks and retries.

### Corrections, Schema Changes, and Retention {#corrections-schema-changes-and-retention}

To preserve the history of a mistaken LOG event, append a correction event. Before deleting and reinserting, check the time range LOG permits you to delete and the required insertion order. LOG does not generally allow arbitrary single-row deletion. For TAG corrections, see [Design for correcting TAG data](/dbms-v2/tables/tag/tag-data-update-correction/#design-correction-tag).

Adding or dropping columns and changing types are separate capabilities. Schema changes are not universally prohibited for LOG or TAG; support depends on the table type and DATA or METADATA area. Check [DDL Syntax](/dbms-v2/sql/syntax/ddl-syntax/) before applying changes.

Continuously appending raw records increases storage use. Define raw-data retention separately from the purpose of ROLLUP statistics. Creating aggregates does not by itself delete raw data.

<a id="time-model-arrival-time"></a>

## Time Models and _arrival_time {#time-models-and-arrival-time}

### Event Time and Arrival Time {#event-time-and-arrival-time}

Event time records when the equipment took a measurement or the event occurred. Arrival time records when the DBMS received it. If a reading taken at 09:00 arrives at 09:05 after the network recovers, the delay is five minutes. Use event time for measurement trends and compare both times to diagnose delays.

Also distinguish precision, time zone, and clock accuracy. Being able to represent nanoseconds does not mean a sensor clock is accurate to a nanosecond. For the time zone used when parsing or displaying DATETIME strings, see [Time Zone Configuration](/dbms-v2/reference/configuration/configuration-timezone/).

### The LOG Table's `_arrival_time` {#the-log-table-s-arrival-time}

LOG automatically includes a DATETIME column named `_arrival_time`. With ordinary input that omits its value, the server records the arrival timestamp. Define a separate DATETIME column if you also need event time.

```sql
CREATE LOG TABLE device_events (
    device_id VARCHAR(20),
    event_time DATETIME,
    status VARCHAR(20)
);
```

Some input paths explicitly supply `_arrival_time`, so it cannot always be treated as the actual time of receipt. For ordering and restrictions on explicit values, see [The LOG Time Model](/dbms-v2/tables/log/arrival-time-model/).

```sql
SELECT device_id, event_time, status
FROM device_events
WHERE _arrival_time >= TO_DATE('2026-07-03 09:00:00', 'YYYY-MM-DD HH24:MI:SS')
  AND _arrival_time <  TO_DATE('2026-07-03 10:00:00', 'YYYY-MM-DD HH24:MI:SS')
ORDER BY _arrival_time;
```

If you just created the table without inserting rows, this query returns no rows. To try it with data, follow the [LOG insert exercise](/dbms-v2/getting-started/quick-start/#store-and-read-one-event) and set the start and end times to cover the actual `_arrival_time` values as described below.

A half-open range `[start, end)` includes the start and excludes the end. This helps you avoid counting the same boundary row twice across successive intervals. `BETWEEN` includes both ends. LOG `DURATION` restricts the interval by `_arrival_time`.

### The TAG Table's BASETIME Column {#the-tag-table-s-basetime-column}

In a time-axis TAG table, the application supplies timestamps in a DATETIME column declared with `BASETIME`. TAG does not use LOG's automatic `_arrival_time` column.

```sql
CREATE TAG TABLE sensor_values (
    name VARCHAR(128) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO sensor_values
VALUES ('temp_sensor_01',
        TO_DATE('2026-07-03 08:55:00', 'YYYY-MM-DD HH24:MI:SS'),
        23.1);
```

Here, `name` identifies the sensor, `time` is the measurement timestamp, and `value` is the measured value. `SUMMARIZED` designates a representative numeric column for related statistics features such as ROLLUP. Creating the table alone does not create aggregates for every interval you might need.

TAG also has a BASE DISTANCE model with a numeric axis instead of time. Consider it for measurements along a distance or position axis, but do not apply time-axis-only functions and policies unchanged. [TAG Schema](/dbms-v2/tables/tag/table-structure-schema/) explains the rules for each axis.

### Compare the two time models {#compare-the-two-time-models}

| Item | LOG | Time-axis TAG |
|---|---|---|
| Special time column | Automatically created `_arrival_time` | Declared `BASETIME` column |
| Meaning of the input timestamp | Server time by default, or an explicitly supplied value | Time specified by the application |
| Separate event time | Can be stored in an ordinary DATETIME column | BASETIME can represent event time |
| Main design question | Which events and fields will be searched? | Which range of which tag will be analyzed? |

Needing event time does not by itself rule out LOG. Choose a table based on tag structure, searches, aggregates, and update and deletion conditions, as well as the meaning of time. DATETIME columns in LOOKUP, VOLATILE, and TRANSACTION are ordinary columns; they do not automatically acquire the special time-axis behavior of LOG or TAG.

Distinguish storage order from display order, too. Specify `ORDER BY` when result ordering matters, and add a tie-breaker when rows with identical timestamps must be ordered.

## Model status and time {#model-status-and-time}

{{< dbms_since "v9.0.0" >}}

Use BOOLEAN for operating status, DATE for production day and TIME for a recurring start time. Store a local appointment in TIMESTAMP WITHOUT TIME ZONE and a sensor observation instant in DATETIME.

[Type ranges and constraints](/dbms-v2/sql/types/)
