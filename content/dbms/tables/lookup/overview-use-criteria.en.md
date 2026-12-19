---
type: dbms
title: When to use LOOKUP for reference data
weight: 10
toc: true
description: Distinguish small persistent code tables from long histories and updates that must commit together.
nextstep: tables/lookup/table-structure-schema
aliases:
  - /dbms/lookup-table-usage/overview-use-criteria/
  - /dbms-9.0/lookup-table-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

LOOKUP suits small reference tables used for frequent questions such as which plant a device is
in. Keep **one row of current attributes per sensor** and retrieve it by primary key.

1. Make sure all rows and indexes fit in memory. [The limit is shared with VOLATILE](/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit).
2. Decide whether current attributes are enough. To preserve records of the previous location, maintain a separate [change history](/dbms/tables/log/).
3. If several tables must roll back together, consider [TRANSACTION](/dbms/tables/transaction/).

<a id="overview-lookup-characteristics"></a>

## LOOKUP table characteristics {#lookup-table-characteristics}

Create a LOOKUP table with `CREATE LOOKUP TABLE`. A `PRIMARY KEY` is required.

```sql
CREATE LOOKUP TABLE ch9_overview (
    sensor_id VARCHAR(64) PRIMARY KEY,
    site      VARCHAR(32),
    unit      VARCHAR(16),
    status    VARCHAR(16)
);
```

LOOKUP tables have the following characteristics.

| Item | Description |
|------|------|
| Main uses | Code tables, device master data, thresholds, and reference data |
| Requirement | `PRIMARY KEY` required |
| Storage | All rows persist and are loaded into memory at server startup |
| Query patterns | Optimized for primary key (PK) lookups. Supports general predicates and JOIN with other tables. |
| Modification patterns | INSERT, UPDATE, DELETE |
| Additional features | SEQUENCE columns and Append duplicate-key policy |

<a id="overview-lookup-use-criteria"></a>

## When to use this table {#when-to-use-this-table}

Consider a LOOKUP table under the following conditions.

- The dataset is relatively small and frequently referenced as a whole.
- All rows and required secondary indexes fit in server memory.
- You manage reference information such as codes, names, locations, units, or states.
- Descriptive information must be joined to source data in TAG or LOG tables.
- Reference values, such as thresholds or settings, can change during operation.
- A `PRIMARY KEY` clearly identifies each row.

For a JOIN that adds descriptions such as location and unit to TAG or LOG data, see
[Queries and Analysis](/dbms/tables/lookup/query-analysis/).

<a id="overview-lookup-not-use"></a>

## When to consider other tables {#when-to-consider-other-tables}

Consider other table types for the following requirements.

| Requirement | Recommended table |
|----------|-------------|
| Large volumes of time-series measurements | TAG |
| Store raw events primarily by appending new rows | LOG |
| Large relational datasets that cannot all fit in memory | TRANSACTION |
| Data requiring transactions and relational business operations | TRANSACTION |
| Current-state cache kept only in server memory | VOLATILE |

LOOKUP is suitable for reference data. Persistence does not make it a disk-oriented large-volume
table. Store source data in LOG or TAG, and use LOOKUP for memory-resident reference data queried
repeatedly. Use TRANSACTION when relational data exceeds available memory or requires complex
business processing.

Clean up the example table as follows.

```sql
DROP TABLE ch9_overview;
```

<a id="overview-lookup-design-flow"></a>

## Design sequence {#design-sequence}

Make the following decisions when designing a LOOKUP table.

1. Choose the `PRIMARY KEY` that identifies each row.
2. Choose a natural key or a surrogate key based on SEQUENCE or AUTO_INCREMENT.
3. Add indexes to columns frequently queried or joined.
4. Validate memory requirements for expected row sizes, row counts, and secondary indexes.
5. Distinguish columns updated during operation from immutable columns.
6. Prepare a query that checks the target scope before bulk changes.

For schema and key design, see
[Table Structure and Schema](/dbms/tables/lookup/table-structure-schema/) and
[PRIMARY KEY Policy](/dbms/tables/lookup/primary-key-policy/).
