---
type: dbms
title: Create LOOKUP tables and manage keys and columns
weight: 30
toc: true
description: Compare explicit keys, AUTO_INCREMENT, and SEQUENCE and change reference columns and indexes.
nextstep: tables/lookup/data-input-mutation
aliases:
  - /dbms/lookup-table-usage/create-alter-drop/
  - /dbms-9.0/lookup-table-usage/create-alter-drop/
---

{{< dbms_since >}}

Decide where equipment IDs will be generated before creating the table. LOOKUP requires a single primary key.

| How to assign numbers | Exercise |
|---|---|
| Reuse an existing number from the equipment management system | [Supply the primary key directly](#create-lookup-table) |
| Assign a database-generated primary key when registering equipment | Omit the key or supply NULL with [AUTO_INCREMENT](#create-lookup-auto-increment) |
| Request the next number in an input expression | Use `NEXTVAL` on a [SEQUENCE](#create-lookup-sequence) column |

If a repeated key should update the existing row, first check how data will arrive. A LOOKUP table
with `AUTO_INCREMENT` cannot use `ON DUPLICATE KEY UPDATE`.

<a id="original-85-creating-lookup-tables"></a>

## Create and manage LOOKUP tables {#create-and-manage-lookup-tables}

Start with a manually assigned ID as the key. Device names and locations can change, so store them
in regular columns.

<a id="create-lookup-table"></a>

## Create a LOOKUP table {#create-a-lookup-table}

```sql
CREATE LOOKUP TABLE ch9_ddl (id INTEGER PRIMARY KEY, name VARCHAR(20));
```

Use meaningful column names for reference data used in production.

```sql
CREATE LOOKUP TABLE ch9_ddl_equip (
    equip_id   LONG PRIMARY KEY,
    equip_name VARCHAR(128),
    location   VARCHAR(64),
    status     VARCHAR(16),
    updated_at DATETIME
);
```

The `PRIMARY KEY` uniquely identifies rows and provides a basis for UPDATE, DELETE, and JOIN. If the
business key combines several columns, encode that combination in a separate key column or use a
SEQUENCE-based surrogate key.

```sql
CREATE LOOKUP TABLE ch9_ddl_price (
    price_key  VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(32),
    region     VARCHAR(16),
    price      DOUBLE
);
```

<a id="create-lookup-auto-increment"></a>

## AUTO_INCREMENT PRIMARY KEY {#auto_increment-primary-key}

{{< dbms_since "v8.7.0" >}}

To have the server generate a numeric PRIMARY KEY, specify `AUTO_INCREMENT` on a single `LONG` or
`INT64` column.

```sql
CREATE LOOKUP TABLE ch9_ddl_registry (
    equip_id   LONG PRIMARY KEY AUTO_INCREMENT,
    equip_name VARCHAR(128),
    location   VARCHAR(64)
);

INSERT INTO ch9_ddl_registry(equip_name, location)
VALUES ('compressor-01', 'SEOUL-A');
```

The server generates a value if you omit the primary key (PK) column or supply NULL. A single `INSERT ... VALUES`
can also specify a key in the range `0..INT64_MAX`. If the supplied key is at least the next automatic
value, the next value advances to `explicit value + 1`. A smaller key does not rewind the sequence.
Both the data and the next automatic value survive a normal restart.

LOOKUP tables with AUTO_INCREMENT do not support `INSERT ... SELECT` or `ON DUPLICATE KEY UPDATE`.
For obtaining inserted IDs through an SDK, see
[ROWID and INSERT Result IDs](/dbms/sql/rowid/).

<a id="create-lookup-sequence"></a>

## Use a SEQUENCE column {#use-a-sequence-column}

If you want to request the next sequence number explicitly, define `LONG PROPERTY(SEQUENCE=1)`
and call `NEXTVAL()` in the insert.

```sql
CREATE LOOKUP TABLE ch9_ddl_alarm (
    seq         LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    sensor_id   VARCHAR(64),
    alarm_type  VARCHAR(32),
    occurred_at DATETIME,
    message     VARCHAR(256)
);

INSERT INTO ch9_ddl_alarm
VALUES (NEXTVAL(seq), 'TEMP-01', 'HIGH', NOW, 'High temperature');
```

For detailed policies, see [SEQUENCE Columns](/dbms/tables/lookup/sequence-column/).
`PROPERTY(SEQUENCE)` and `AUTO_INCREMENT` are separate features and must not be specified together
on one column.

<a id="alter-lookup-column"></a>

## Add and drop columns {#add-and-drop-columns}

In Standard Edition, you can add and drop numeric ARRAY columns in LOOKUP tables.

```sql
ALTER TABLE ch9_ddl_equip
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE ch9_ddl_equip
    DROP COLUMN (limits);
```

When rows already exist, adding `DEFAULT` as above also fills those rows with `[0.0000, NULL]`.
Without a default, the entire array is NULL. The number of default elements must fit the declared
limit. An array cannot be a primary key or index key.

For supported types and limitations, see [Numeric ARRAY Types](/dbms/sql/types/array/).

<a id="alter-lookup-index"></a>

## Add indexes {#add-indexes}

Add indexes to columns frequently queried or used in JOIN predicates.

```sql
CREATE INDEX ch9_ddl_loc_idx ON ch9_ddl_equip(location);
CREATE INDEX ch9_ddl_status_idx   ON ch9_ddl_equip(status);
```

The PRIMARY KEY column already has an index. Avoid creating a duplicate. Extra indexes increase
the cost of inserts and updates, so add them only for columns with clear query requirements.

<a id="delete-lookup-data"></a>

## Delete data and drop the table {#delete-data-and-drop-the-table}

For `ch9_ddl_equip`, this section **created the definition only and registered no equipment**.
Both deletions below affect 0 rows, and the intervening `COUNT(*)` also returns 0. To see one retired
device actually removed, follow the [conditional deletion exercise](/dbms/tables/lookup/predicate-update-delete/#condition-lookup-delete).

Use `DELETE` to remove rows. For a single-row deletion, select the row by its primary key (PK).

```sql
DELETE FROM ch9_ddl_equip
WHERE equip_id = 1001;
```

Bulk deletion can use general predicates. For production data, first check the target count with the
same predicate.

```sql
SELECT COUNT(*)
FROM ch9_ddl_equip
WHERE status = 'RETIRED';

DELETE FROM ch9_ddl_equip
WHERE status = 'RETIRED';
```

Use `DROP TABLE` to remove the table itself.

```sql
DROP TABLE ch9_ddl_alarm;
DROP TABLE ch9_ddl_registry;
DROP TABLE ch9_ddl_price;
DROP TABLE ch9_ddl_equip;
DROP TABLE ch9_ddl;
```

`DROP TABLE` removes both the definition and data. Back up or export data first when needed.

<a id="create-lookup-limitations"></a>

## Considerations {#considerations}

- A `PRIMARY KEY` is required for LOOKUP tables.
- Specify exactly one `PRIMARY KEY` column.
- To change a `PRIMARY KEY` value, delete the existing row and insert it with the new key.
- Consider TRANSACTION tables when reference data grows or query/update patterns become complex.
