---
type: dbms
title: "SQL support by table type"
weight: 20
toc: true
description: "Check the restrictions on inserting, updating, and deleting rows for your table type."
aliases:
  - /dbms/data-modeling-table-design/table-types-type-manageable/
  - /dbms-9.0/reference/support-scope-constraints/table-types-type/
  - /dbms-9.0/data-modeling-table-design/table-types-type-manageable/
---

If you are still choosing a table, first distinguish [measurements, events, business changes and state](/dbms/tables/). A measurement correction and an update to reference information use different criteria to select rows.

{{< dbms_since >}}

## Which operation is essential? {#which-operation-is-essential}

Even for a single device, temperature history and administrative information use different update methods. The following table pairs **supported operations with their conditions**.

| Desired operation | Table and conditions to choose |
|---|---|
| Correct only the erroneous temperatures for one device | Time-based TAG. In Standard 8.7 and later, restrict both tag and time. |
| Delete logs starting with the oldest | [Retention-style LOG deletion](/dbms/tables/log/operations-lifecycle/). A general `DELETE WHERE` cannot select arbitrary rows. |
| Change the status of several devices at the same site | Use [general LOOKUP predicates](/dbms/tables/lookup/predicate-update-delete/), available from 8.7. |
| Change one in-memory state by device number | Match the primary key on [VOLATILE](/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update). |
| Roll back changes on two tables together | Use [TRANSACTION](/dbms/reference/support-scope-constraints/rdb/) tables on the same connection. |

Even when the overview shows O for `DELETE`, the way you specify which rows to delete differs. For VOLATILE, conditional deletion requires the primary key. Omitting `WHERE` deletes all rows.

## Table type overview {#table-type-overview}

| Table Type | Primary Use |
|------------|----------|
| **TAG** | High-speed time-series sensor ingestion and aggregation (ROLLUP) |
| **LOG** | Sequential storage of logs/events in defined columns and text search |
| **LOOKUP** | Metadata, code tables, and reference data (supports UPDATE/DELETE) |
| **VOLATILE** | In-memory server state and caches. Rows disappear on restart. |
| **TRANSACTION** | {{< dbms_since "v8.7.0" >}} General relational data requiring transactions in Standard |

## Feature support matrix {#feature-support-matrix}

The table below applies to Standard. For a Cluster deployment, first check [support by edition](/dbms/reference/support-scope-constraints/edition/). For example, Cluster allows TAG table creation but does not support UPDATE on measurements.

| Feature | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| **Writes** | | | | | |
| INSERT (SQL) | O | O | O | O | O |
| **Updates/Deletes** | | | | | |
| UPDATE | △ | X | O | O | O |
| DELETE | O | O | O | O | O |
| **Transactions** | | | | | |
| Transaction (COMMIT/ROLLBACK) | X | X | X | X | O |
| **Aggregation and Search** | | | | | |
| ROLLUP | O | X | X | X | X |
| Text search (KEYWORD INDEX) | X | O | X | X | X |
| BM25, HNSW and IVF search indexes (9.0) | X | X | X | X | O |
| **JSON** | | | | | |
| JSON columns | O | O | O | X | O |
| JSON path query | O | O | O | X | O |
| **Fixed-point Numbers** | | | | | |
| DECIMAL / NUMERIC columns | O | O | O | O | O |
| **Numeric ARRAYs** | | | | | |
| ARRAY column creation | O | O | O | O | O |
| ARRAY ADD/DROP COLUMN | △ | O | O | O | O |
| **Indexes** | | | | | |
| Default indexes | O | O | O | O | O |
| LSM indexes | X | O | X | X | X |
| **Queries** | | | | | |
| SELECT | O | O | O | O | O |
| Latest-value queries (`SCAN_BACKWARD`, TAG stat) | O | X | X | X | X |
| JOIN (with other tables) | △ | △ | O | O | O |
| Subquery | O | O | O | O | O |
| VIEW | O | O | O | O | O |

> O indicates support, X indicates no support and △ indicates partial support or additional constraints.

The “Latest-value queries” row covers TAG-specific statistics and access methods. For recent records on other table types, order by timestamp and a column that breaks ties. In 9.0 Standard, consider [LATEST ON](/dbms/query/latest/) if you can specify a time for each group. LOG KEYWORD search and [BM25 search](/dbms/sql/syntax/search-syntax/) on TRANSACTION differ in purpose and syntax.

Append support by table type depends on the client API. For the language and API you use, check the [SDK Append Support Matrix](/dbms/connect/sdk-support-scope/#append-table-type-matrix).

DECIMAL is an exact fixed-point type available in all five table types. `NUMERIC`, `DEC`, `FIXED` and `NUMBER` are aliases for DECIMAL. The maximum precision is 65 digits and the maximum scale is 30. See [DECIMAL and NUMERIC fixed-point types](/dbms/sql/types/decimal-numeric-fixed-point/) for details.

Standard Edition supports ARRAY ADD/DROP on LOG, VOLATILE, LOOKUP, TRANSACTION and TAG METADATA. In the TAG column, `△` means only TAG METADATA qualifies. ALTER cannot add ordinary TAG DATA columns. Cluster Edition supports the LOG path only. See [DDL syntax](/dbms/sql/syntax/ddl-syntax/#add-column) and [numeric ARRAY types](/dbms/sql/types/array/) for syntax and DEFAULT rules for existing rows.

## Main constraints {#main-constraints}

### TAG table UPDATE constraints (△, Standard Edition) {#tag-table-update-constraints-standard-edition}

From 8.7 onward, you must meet all of the following conditions to change measurements on a time-based TAG table in Standard Edition.

- Include a tag condition (`name =`, `name IN` or `name LIKE`) in `WHERE`.
- Include a BASETIME column predicate in `WHERE`
- SET targets must be actual data columns
- Data UPDATE cannot modify `time` (BASETIME), `name`, or metadata columns
- On the right of SET, use only constants, bound values and expressions that do not refer to columns in the existing row.

Run this example only on a **practice TAG table in 9.0 Standard**. If the `SENSOR_DATA` table from another exercise is LOG, the table type disallows `UPDATE` and you receive `ERR-02278`. Check the table type first even if the name matches.

Run this setup SQL once in an empty practice environment. If `scope_sensor_tag` already exists, use a different name throughout and leave the existing table untouched.

```sql
CREATE TAG TABLE scope_sensor_tag (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
INSERT INTO scope_sensor_tag VALUES
    ('sensor01', TO_DATE('2024-01-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO scope_sensor_tag VALUES
    ('sensor01', TO_DATE('2026-07-01 12:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100);
```

First verify the two rows with `SELECT name, time, value FROM scope_sensor_tag ORDER BY time;`. Proceed only if you see both 20 in 2024 and 100 in 2026. If the results differ, check [Queries immediately after insertion](/dbms/architecture/visibility/) before doing anything else. Do not insert the data again. The next statement restricts both the tag and the time to update only the second row.

```sql
UPDATE scope_sensor_tag
   SET value = 101
 WHERE name = 'sensor01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');

SELECT name, time, value FROM scope_sensor_tag ORDER BY time;
```

The 2024 value stays at 20. Only the 2026 value changes from 100 to 101. Keep this table for the [time-range query](#tag-latest-value-and-time-range-queries) below.

The following statement **intentionally tries to change BASETIME to demonstrate the error**. Even with both tag and time conditions in `WHERE`, you cannot change the time axis in `SET`. Skip this example in scripts that expect every statement to succeed.

```sql
UPDATE scope_sensor_tag
   SET time = SYSDATE
 WHERE name = 'sensor01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

For details, see [TAG Data UPDATE Support](/dbms/reference/support-scope-constraints/tag-data-update/).

### Transaction scope of LOOKUP and VOLATILE {#transaction-scope-of-lookup-and-volatile}

Each DML statement on a LOOKUP or VOLATILE table takes effect independently. These tables do not participate in transactions that group several DML statements on TRANSACTION tables with `BEGIN` and `COMMIT` or `ROLLBACK`.

Also check whether the rows survive a restart. In this example, a new table issues automatic numbers 1 and 2. After restarting the server, insert another row.

| Table | Existing rows immediately after restart | Next automatic number |
|---|---:|---:|
| LOOKUP | 2 rows | 3 |
| TRANSACTION | 2 rows | 3 |
| VOLATILE | Only the definition remains, with 0 rows. | 1 |

VOLATILE needs a [procedure for reloading the cache from the source](/dbms/tables/volatile/operations-lifecycle/). Numbers can repeat after a restart. Do not use the [automatic number](/dbms/sql/syntax/auto-increment-syntax/) alone to link records across a restart.

### JSON column support {#json-column-support}

JSON columns are supported in TAG, LOG, LOOKUP, and TRANSACTION tables. VOLATILE does not support JSON columns. LOOKUP JSON columns can be ordinary columns but cannot be primary keys. See [JSON Support by Table Type](/dbms/sql/types/table-types-type-support-scope-json/).

## TAG latest-value and time-range queries {#tag-latest-value-and-time-range-queries}

Continue with `scope_sensor_tag` from the earlier exercise. A backward scan reads up to five recent rows for that tag. The second query checks observations on January 1, 2024.

```sql
-- Read the latest five values for a specific tag.
SELECT /*+ SCAN_BACKWARD(scope_sensor_tag) */ *
  FROM scope_sensor_tag
 WHERE name = 'sensor01'
 LIMIT 5;

-- Query a time range
SELECT * FROM scope_sensor_tag
WHERE name = 'sensor01'
  AND time BETWEEN TO_DATE('2024-01-01','YYYY-MM-DD') AND TO_DATE('2024-01-02','YYYY-MM-DD');
```

With only the practice data above, expect two rows from the first query and one row with a measurement of 20 from the second. The second query’s `BETWEEN` also includes exactly midnight on January 2. To avoid counting the next day’s first row twice in daily reports, include the start and exclude midnight of the following day. At the end, use `DROP TABLE scope_sensor_tag` only to remove the table you created.

## New column types {#new-column-types}

{{< dbms_since "v9.0.0" >}}

TAG, LOG, LOOKUP, VOLATILE and TRANSACTION accept BOOLEAN, DATE, TIME and TIMESTAMP WITHOUT TIME ZONE as regular columns. Keep TAG BASETIME as DATETIME. TRANSACTION requires Standard.

[Type ranges and constraints](/dbms/sql/types/)
