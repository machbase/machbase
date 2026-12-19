---
type: dbms
title: VOLATILE primary keys and REDBLACK indexes
weight: 60
toc: true
description: Compare lookups by device ID and by name and choose secondary indexes that justify their memory use.
nextstep: tables/volatile/operations-lifecycle
aliases:
  - /dbms/volatile-table-usage/index-performance/
  - /dbms/volatile-table-usage/red-black-index/
  - /dbms-9.0/volatile-table-usage/index-performance/
  - /dbms-9.0/volatile-table-usage/red-black-index/
---

{{< dbms_since >}}

Find the row with device ID 1 and the row with the name `west device`. The primary key index can
locate the ID. For frequent name searches, you can add a `REDBLACK` index on the name column.

Adding a regular column index leaves [UPDATE and conditional DELETE](/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update)
restricted to primary key equality. Distinguish query predicates from modification predicates.

<a id="original-85-volatile-indexes"></a>
<a id="index-strategy-red-black"></a>

## Supported indexes {#supported-indexes}

Declaring a `PRIMARY KEY` creates an index for key lookups. You can add `REDBLACK` indexes to
ordinary columns. VOLATILE tables do not support `BITMAP` or `KEYWORD` indexes.

Run the following example in order from table creation through cleanup.

```sql
CREATE VOLATILE TABLE ch10_index (
    id       INTEGER PRIMARY KEY,
    name     VARCHAR(20),
    status   VARCHAR(16)
);

CREATE INDEX ch10_index_name_idx
ON ch10_index(name) INDEX_TYPE REDBLACK;

INSERT INTO ch10_index VALUES (1, 'west device', 'ACTIVE');
INSERT INTO ch10_index VALUES (2, 'east device', 'INACTIVE');

SELECT id, name
FROM ch10_index
WHERE name = 'west device';

DROP INDEX ch10_index_name_idx;
DROP TABLE ch10_index;
```

One row matches, with ID 1 and name `west device`. If several devices share that name, a regular
index also finds the others. Use the primary key to identify a single row.

## Design criteria {#design-criteria}

- Use a `PRIMARY KEY` for single-row key lookups and updates.
- Add secondary indexes only for repeated equality or range predicates on ordinary columns.
- Table data and indexes both consume memory. Remove unused indexes.
- Compare response time and memory usage before and after creating indexes, using actual query predicates and row counts.

For syntax details, see [Index Syntax](/dbms/sql/syntax/index-syntax/).
