---
type: dbms
title: Design LOOKUP columns and estimate memory
weight: 20
toc: true
description: Store a sensor’s location, unit, and state in one row and size the full set of rows and secondary indexes.
nextstep: tables/lookup/primary-key-policy
aliases:
  - /dbms/lookup-table-usage/table-structure-schema/
  - /dbms-9.0/lookup-table-usage/table-structure-schema/
---

{{< dbms_since >}}

Manage the location, unit and active status of sensor `TEMP-01` in one row. Use the sensor ID as
the primary key and put attributes that can change on site in regular columns.

| Item | Design check |
|---|---|
| Sensor ID | Check that one [primary key](/dbms/tables/lookup/primary-key-policy/) column uniquely identifies the sensor |
| Location, unit and state | Use [regular columns and indexes](/dbms/tables/lookup/index-performance/) for frequent filters and joins |
| Device-specific settings | Use a [JSON column](/dbms/tables/lookup/json-column-query/) and consider query frequency and document size |
| History entry number | Consider [SEQUENCE](/dbms/tables/lookup/sequence-column/) for small administrative histories and [LOG](/dbms/tables/log/) for continuously growing raw records |

<a id="lookup-table-design"></a>

## LOOKUP table design {#lookup-table-design-2}

LOOKUP tables store code lists and reference data. A PRIMARY KEY identifies each row. They support
UPDATE/DELETE by primary key or general predicates and store data persistently on disk.

### Persistent storage and in-memory queries {#persistent-storage-and-in-memory-queries}

LOOKUP uses two storage layers to combine persistence with in-memory queries.

1. Modified rows are written to persistent storage so they survive restarts.
2. At startup, the server reads all LOOKUP rows from persistent storage and reconstructs in-memory rows containing all column values.
3. Each in-memory row is registered in the red-black tree index for the required `PRIMARY KEY`.
4. SQL queries use the reconstructed in-memory rows and indexes.

You can think of one row as the following key-value pair.

```
PRIMARY KEY                       Other column values
sensor_id = 'TEMP-01'  ───────►  { site, unit, status, ... }
          key                              value
```

This makes LOOKUP particularly useful for `PRIMARY KEY` searches while retaining the SQL table
interface, general predicates, JOIN and secondary indexes. Although the data persists on disk,
queries rely on all rows being in memory. Every row and every red-black tree secondary index you
create uses memory. During schema design, account for variable-length columns, JSON values and
secondary index sizes as well as the row count.

Include the [limit shared with VOLATILE](/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)
in your memory budget. Once you have settled on a schema, review [equipment and threshold examples](/dbms/tables/lookup/patterns-scenarios/), [multi-row changes](/dbms/tables/lookup/predicate-update-delete/)
and [backup and recovery](/dbms/tables/lookup/operations-lifecycle/#recovery-support-scope-backup-lookup) in order.

## Status and schedule columns {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

Use BOOLEAN for an enabled flag and TIME for daily startup by device code. On Cluster, validate NULL
in the application as well as declaring NOT NULL on ordinary columns.

[Type ranges and constraints](/dbms/sql/types/)
