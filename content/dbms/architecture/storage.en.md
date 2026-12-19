---
type: dbms
title: Storage and SQL execution
weight: 30
toc: true
description: Queries that return the same results may require different work depending on the columns and ranges read, sort order, and size of intermediate results.
aliases:
  - /dbms/core-concepts/storage-execution-architecture/
  - /dbms-9.0/core-concepts/storage-execution-architecture/
---

{{< dbms_since >}}

To find one motor’s average temperature, you need the sensor name, the start and end times, and the temperature column. For longer ranges, distinguish **reducing the data to scan** from **reducing repeated calculations**.

| Source of work | Check first |
|---|---|
| Large scan | Name and time predicates, required columns, and index scan range |
| Repeated aggregation of the same interval | Whether a ROLLUP exists at the required interval |
| Large sorts and joins | Sort keys, filters applied before the join, and the number of intermediate rows |
| Memory pressure | Number of concurrent operations and per-operation limits |

<a id="architecture-machbase"></a>

## Machbase Architecture Overview {#machbase-architecture-overview}

Users send write and query requests through `machsql` or an SDK. The server checks SQL syntax, objects, and permissions, chooses an execution method, accesses stored data, and returns the results. Storage and execution behavior depend on the table type and Edition.

### Standard Edition Architecture {#standard-edition-architecture}

Standard Edition handles SQL processing and storage in a single database server. Time-series ingestion into LOG and TAG, relational changes in TRANSACTION, and reference data or state in LOOKUP and VOLATILE each use a path suited to the table's characteristics.

```text
Client (machsql or SDK)
          │ Ingestion and query requests
          ▼
Machbase DBMS server
  SQL parsing and planning
  Storage and index access by table
  Memory buffers and background work
          │
          ▼
Stored data by table type
```

This is a conceptual diagram of the roles involved. It does not mean that every request uses the same storage path or that an API call immediately writes a disk file.

### Cluster Edition Architecture {#cluster-edition-architecture}

Cluster Edition divides work among several node roles. Ordinary application SQL connections use a Broker, while Warehouses store time-series data and execute queries. Coordinators manage cluster metadata and node state, Lookup nodes process reference data, and Deployers handle deployment and node management.

Distributing data across groups shares processing and storage load. Replication within a group prepares for failures. These are different goals: adding nodes does not make every query faster by the same factor or automatically recover from every failure.

For feature differences, see [Edition Concepts](/dbms/concepts/concepts-edition/). Deployment and recovery procedures are covered in [Cluster Installation](/dbms/operations/install/cluster-edition/) and [Cluster Operations](/dbms/operations/admin/cluster/).

### Write and Query Flows {#write-and-query-flows}

A write can be understood as checking the target table and columns, converting and validating values, and transferring and storing data. SQL and Append APIs report processing results differently, so applications must follow the error-handling and completion rules of their chosen path.

A query involves SQL analysis and planning, data access, condition evaluation, aggregation, joins, sorting, and result delivery. Not every query processes data in exactly that order; the actual execution plan determines the access order.

<a id="storage-columnar-compression-column"></a>

## Columnar Storage and Compression {#columnar-storage-and-compression}

### Row-Oriented and Column-Oriented Storage {#row-oriented-and-column-oriented-storage}

Row-oriented storage groups values belonging to one row. Column-oriented storage groups values from the same column. The following illustration compares the ideas; it is not a literal diagram of the on-disk files.

```text
Logical rows
  (time1, sensorA, 23.1)
  (time2, sensorA, 23.5)
  (time3, sensorB, 18.0)

Row layout     [time1, sensorA, 23.1] [time2, sensorA, 23.5] ...
Column layout  [time1, time2, time3] [sensorA, sensorA, sensorB] [23.1, 23.5, 18.0]
```

Machbase's LOG and TAG time-series storage uses column-level access and compression. This can reduce the amount of data read when an analysis needs only a few columns across many rows. However, even a temperature average may also need sensor and timestamp data to evaluate its conditions.

Row-oriented systems can also use indexes or partitions to read only relevant ranges. Compare the number of rows and columns read and the access path, rather than assuming that row-oriented storage always reads every row or that column-oriented storage is always faster. The relational storage of TRANSACTION and the memory characteristics of LOOKUP and VOLATILE should not be interpreted as identical to LOG and TAG storage.

### When Compression Helps {#when-compression-helps}

Values in a column share a type, and sensor values or timestamps may exhibit repeated or similar patterns. These characteristics can help compression. Noisy values, irregular strings, and mixed input ordering can produce different results.

Time-series timestamps are not necessarily monotonically increasing. Late measurements and input from multiple sources may be interleaved. Measure compression and processing performance with the actual types, value distributions, input order, and settings, rather than assuming a particular algorithm or compression ratio.

### Partitions and Read Ranges {#partitions-and-read-ranges}

A partition divides data into manageable portions. Using query conditions and stored range information to skip unrelated portions reduces reads. This is called partition pruning.

LOG and TAG storage units do not necessarily correspond to a user-defined day or month. The actual access range depends on tag and axis conditions, data distribution, and each table's storage structure. A time condition alone does not establish that only the necessary data is read; check execution plans and measurements.

<a id="indexing-basics"></a>

## Indexing Principles {#indexing-principles}

An index is an access path for finding data that matches a condition. It can help when the target is a small fraction of the data, but another path may be better for an aggregate that reads most rows. Indexes also require storage and maintenance during writes and updates.

| Table type | Basis for considering access paths |
|---|---|
| TAG | Tag name and ranges on the time or distance axis |
| LOG | `_arrival_time` conditions and supported search indexes |
| TRANSACTION | PRIMARY KEY, UNIQUE, and general indexes |
| LOOKUP and VOLATILE | Memory-resident keys and supported secondary indexes |
| Search indexes on TRANSACTION tables (9.0 Standard) | BM25 for keywords, HNSW or IVF for vector nearest-neighbor search |

A monthly average across all sensors reads a different share of the data than the last minute for sensor A. The two queries can perform differently even on the same table. For joins, also check the size of each input and the join predicates.

Vector nearest-neighbor search is a path that **finds nearby candidates** rather than every row matching a condition. The result set for the same question can therefore vary with the index settings, and when you need exact results you specify the Exact path. That difference is covered in [AI Vector Search](/dbms/ai-search/search-indexes/). Search indexes are used on TRANSACTION tables in Standard Edition.

See [Schema Object Definitions](/dbms/schema-design/schema-objects-definition/) for supported indexes and restrictions, and [Index Tuning](/dbms/operations/tuning/index-tuning/) for measurement and adjustment.

<a id="execution-concepts-plan-cache"></a>

## Caches and Execution Plans {#caches-and-execution-plans}

### SQL Execution {#sql-execution}

The server checks SQL syntax, types, and objects, identifies executable access paths using conditions and indexes, and processes the actual data. An execution plan describes that method. The cost of building a plan differs from the cost of reading data according to the plan.

### Plan Reuse and PVO Cache {#plan-reuse-and-pvo-cache}

The PVO Statement Cache reuses parsing, validation, optimization results, and execution plans for reusable SQL, reducing repeated preparation work. It does not cache result rows: reusing a plan still requires reading data and evaluating conditions.

Caches such as Min-Max Cache use stored range information to reduce the data that needs to be read. Distinguish execution-plan caching from caches used for data access. Decide which cache to enlarge after examining hit rates and memory use.

### Inspecting a Plan with EXPLAIN {#inspecting-a-plan-with-explain}

The following example uses the `sensor_values` table created in [Data Model Concepts](/dbms/concepts/concepts/#time-model-arrival-time).

```sql
EXPLAIN SELECT AVG(value)
FROM sensor_values
WHERE name = 'temp_sensor_01'
  AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD')
  AND time <  TO_DATE('2026-07-03', 'YYYY-MM-DD');
```

The end time above is midnight at the start of July 3. That excludes the sample at 08:55 on July 3. To include it, move the end boundary to midnight on July 4 and run the query without `EXPLAIN`.

Use the plan to inspect data access and condition evaluation. A plan alone does not show the actual response time or amount of disk I/O, so also measure execution with representative data. Distinguishing a first run with empty caches from a run that reuses cached information makes the results easier to interpret.

Check PVO cache hit and eviction statistics in `V$PVO_CACHE_STAT` and cached SQL in `V$PVO_CACHE_LIST`. For configuration and diagnosis, see [Cache and Memory Tuning](/dbms/operations/tuning/cache-tuning-memory/#pvo-cache).
