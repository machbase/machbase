---
type: dbms-v2
title: Machbase and your first data model
weight: 10
toc: true
original: /dbms/getting-started/overview/
description: Store temperature readings, stop alarms, and maintenance records so you can relate them to the same motor.
nextstep: getting-started/quick-start
---

Machbase V9 handles measurements, equipment information, work records, files, and documents at the industrial edge. The DBMS stores records and lets you analyze them with SQL. If a machine stops, how do you connect three questions? How hot was it? Which alarm went off? What was the last part replaced?

{{< v2-figure "model" >}}

## What belongs in one row? {#introduction}

{{< dbms_since >}} Start with the building blocks of SQL: rows, columns, and tables.

A table holds records with the same structure. In the temperature table below, **one row** represents one reading from a single sensor at a particular time. Each **column** holds one part of the record. Assume each machine has one temperature sensor.

| Sensor name | Measured at | Temperature (°C) |
|---|---|---:|
| `plant1.motor7.temp` | 09:00:00 | 23.1 |
| `plant1.motor7.temp` | 09:00:01 | 23.5 |
| `plant1.motor8.temp` | 09:00:01 | 18.0 |

The first two rows come from the same motor, one second apart. The second and third come from different motors at the same time. These rows tell you two things about motor 7.

- Its latest temperature was **23.5°C**.
- Its temperature **rose by 0.4°C in one second**. If each new reading overwrites the previous one, you lose the information needed to calculate that change.

### Choose columns and types {#choose-columns-and-types}

Define the columns as name (`VARCHAR`), time (`DATETIME`), and temperature (`DOUBLE`). The table and column names, data types, and primary keys form the **schema**. The primary key serves a different purpose in each table type. A TAG name identifies a sensor, so you can add readings at different times for the same name. A TRANSACTION primary key identifies a single row.

The DBMS stores data, processes requests, and controls who can read or write each dataset. SQL is the language you use to make those requests.

| Question | SQL to use |
|---|---|
| Which fields and types should I store? | Define the structure with `CREATE TABLE`. |
| How do I add one reading? | Add a row with `INSERT`. |
| Which columns should I read? | List the output columns in `SELECT`. |
| How do I isolate motor 7’s records? | Filter by sensor name and time range in `WHERE`. |
| How do I find the highest temperature for each sensor? | Use `GROUP BY` to group by sensor and `MAX` to get each maximum. |
| How do I put the latest reading first? | Use `ORDER BY` to sort the times in descending order. |

Try inserting readings in [Your first sensor readings](/dbms-v2/getting-started/first-sensor/).

### Current State and Historical Records {#current-state-and-historical-records}

A status display may need only the latest value. To investigate a stop, you need readings around the alarm. Network outages can cause gaps and late arrivals. Decide whether to analyze **when the device took the reading** or **when the server received it**. See [Event time and arrival time](/dbms-v2/tables/log/arrival-time-model/).

### Measurements, Events, and Reference Data {#measurements-events-and-reference-data}

A motor’s model rarely changes. Keep a shared equipment identifier and use `JOIN` to retrieve the specifications and maintenance records you need, without copying them into every temperature row.

| Record | What a record represents | Motor 7 example |
|---|---|---|
| Measurement | A value measured by a sensor | 23.5°C at 09:00:01 |
| Event | Something that happened | Stop alarm at 10:00:00 |
| Reference data | Attributes of the equipment | Model M7, installed in plant 1 |
| Work history | Work performed by maintenance staff | Bearing replaced the day before |

If different sites reuse equipment numbers, identify a machine by both its site and its number. The [time join example](/dbms-v2/query/joins/interpolate/#factory-device) shows what can go wrong with a single key.

## Choosing a Table for Your Data {#choosing-a-table-for-your-data}

| Table type | Typical use | Design question |
|---|---|---|
| [TAG](/dbms-v2/tables/tag/) | Sensor history indexed by name and time or distance | Do you often read ranges or compute statistics for a specific sensor? |
| [LOG](/dbms-v2/tables/log/) | Events such as alarms and service logs | Do you append multiple fields per event and filter by time or text? |
| [LOOKUP](/dbms-v2/tables/lookup/) | Reference data that must survive a restart, such as an equipment register | Can the data you look up by key fit in memory? |
| [TRANSACTION](/dbms-v2/tables/transaction/) | Business data that requires updates and transactions | On Standard Edition, do you need to commit or roll back work orders and parts updates together? |
| [VOLATILE](/dbms-v2/tables/volatile/) | Current state you can reconstruct | Can you rebuild it from another source if the rows disappear on restart? |

{{< dbms_version_status "changed" "v8.7.0" >}}
If `CREATE TABLE` omits the table type, 8.5 creates LOG tables and 8.7.0 and later create TRANSACTION tables. In 9.0, use `CREATE LOG TABLE` to explicitly create a log. See [DDL by table type](/dbms-v2/sql/syntax/ddl-syntax/#table-types) and the [table selection guide](/dbms-v2/schema-design/table-types-selection-type/).

## Put stored data to work {#problems-solved}

| Task | Where to look |
|---|---|
| Continuously collect sensor data and alarms | [Choose an ingestion method](/dbms-v2/ingestion/) |
| Compare vibration and temperature readings collected at different rates | [Time-Series JOIN](/dbms-v2/query/joins/) |
| Rerun minute and hourly reports | [TAG and ROLLUP](/dbms-v2/tables/rollup/) |
| Inspect CSV, Parquet, and HDF5 before moving the source files | [Query files directly](/dbms-v2/files/read/) |
| Find similar repairs and supporting documents | [Vector search, keyword search, and GraphRAG](/dbms-v2/ai-search/) |
| Set retention periods and prepare for outages | [Retention policies](/dbms-v2/operations/admin/policy-data-retention/) and [backup and recovery](/dbms-v2/operations/admin/backup-restore-mount/) |

ROLLUP computes interval statistics from raw readings. Compression reduces storage, and retention policies remove old data. Keep the raw readings if you may need to check individual times or values later, even when you have aggregates.

Review [Core concepts](/dbms-v2/concepts/) before choosing indexes and retention periods for your ingestion rate, query ranges, and server resources. Begin the exercises with the [10-minute quick start](/dbms-v2/getting-started/quick-start/).
