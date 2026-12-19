---
type: dbms
title: Create, alter, and drop TAG tables
weight: 30
toc: true
description: Compare DDL for time and distance axes, then review METADATA changes and ROLLUP dependencies.
nextstep: tables/tag/data-input-mutation
aliases:
  - /dbms/tag-table-usage/create-alter-drop/
  - /dbms-9.0/tag-table-usage/create-alter-drop/
---

{{< dbms_since >}}

The first two columns identify **the subject and the measurement axis**. Putting a reading directly
after the name makes it the axis column and causes creation to fail. Use `BASETIME` for temperature
history or `BASEDISTANCE` for pipe inspections. Define readings starting with the third column.

| Practice target | What to check after creation |
|---|---|
| `ch5_tag_ddl` | `value` by time, `location` by sensor and `SUMMARIZED` for representative statistics |
| `ch5_distance_ddl` | Fractional `distance` and measurement `value`. Time-based ROLLUP is unsupported. |

<a id="original-85-creating-tag-tables"></a>

## Create a TAG table {#create-a-tag-table}

The first two columns in a TAG table have fixed roles. The name and axis columns are required.
Creation fails if you reverse their order or put them in different positions.

| Position | Purpose and properties |
| --- | --- |
| First | The tag name. Specify `PRIMARY KEY` on a `VARCHAR` column. Other types are unsupported. This name identifies a sensor, machine or inspection run observed repeatedly. Multiple DATA rows can share one tag name, so the key is not unique per row as it would be in a relational table. |
| Second | The axis orders readings by time, distance or position. Use `DATETIME BASETIME` for time. For distance, specify `BASEDISTANCE` on a `DOUBLE`, `LONG` or `ULONG` column. Each TAG table can define only one axis, either time or distance. |
| Third and later | DATA columns vary with each observation, such as temperature, pressure, state and quality code. Supported types include numeric types, `VARCHAR`, `DATETIME`, JSON, numeric ARRAY and BINARY. Mark one representative value with `SUMMARIZED` to use it for per-tag value statistics and automatic ROLLUPs. This optional designation is allowed only on the third column. |

Within DATA, use ARRAY only outside the name, axis and `SUMMARIZED` columns. TAG DATA cannot store
the LOG types `TEXT`, `CLOB` or `BLOB`. Use `VARCHAR` for longer strings and `BINARY` for binary
data. See the [data type reference](/dbms/sql/types/) for syntax and ranges.

Declare attributes stored once per tag in a separate `METADATA` clause, outside the column positions
above. In the time-axis example below, `location` is such an attribute.

The following two tables are for this independent exercise. Check that those names are unused,
then run the statements in order. Choose the time or distance axis that matches your data. Distance-based
TAG tables do not support ROLLUP.

### Time-based TAG {#time-based-tag}

```sql
CREATE TAG TABLE ch5_tag_ddl (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
) METADATA (
    location VARCHAR(64)
);
```

`SUMMARIZED` has two effects. First, each tag’s STAT view accumulates value statistics such as `MIN_VALUE`
and `MAX_VALUE` for this column. Without a `SUMMARIZED` column, STAT stores only the row count
and axis range. Second, this column is the target for automatic creation with `WITH ROLLUP` and
for whole-document JSON ROLLUPs.

A regular numeric ROLLUP specifies the column directly with `CREATE ROLLUP ... ON table(column)`
and can be created without `SUMMARIZED`. You may omit this attribute if you do not need value statistics
and will create the ROLLUP yourself. Supported numeric types and JSON are eligible. For creation
requirements, see [Design a ROLLUP target table](/dbms/tables/rollup/target-tag-table-design/).

Use `METADATA` for attributes stored once per tag, such as location and unit. Define values that
vary by reading as regular data columns.

### Distance-based TAG {#distance-based-tag}

```sql
CREATE TAG TABLE ch5_distance_ddl (
    name     VARCHAR(32) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE
);
```

Use `DOUBLE` for fractional distances, or `LONG`/`ULONG` for integer axes according to range.

## Alter a TAG table {#alter-a-tag-table}

The METADATA ADD/DROP exercise requires Standard Edition. Arbitrary TAG DATA
column changes are restricted. Consider migrating to a new table for schema
expansion. Metadata columns can be added or dropped with supported syntax.

```sql
ALTER TABLE ch5_tag_ddl
    METADATA ADD COLUMN (team VARCHAR(32));

ALTER TABLE ch5_tag_ddl METADATA
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE ch5_tag_ddl
    METADATA DROP COLUMN (team);

ALTER TABLE ch5_tag_ddl METADATA
    DROP COLUMN (limits);
```

In Standard Edition, you can add a numeric ARRAY column to TAG METADATA. Existing tags receive
the specified default `[0.0000, NULL]`. Tags automatically registered by a DATA insert after this
change do not receive that default again. Their entire array is NULL. [Compare two tags](/dbms/tables/tag/tag-metadata/#meta-array-default)
to distinguish this from an array with one NULL element.

Ordinary TAG DATA ARRAY columns can be declared at `CREATE TABLE` but not added
with ALTER. TAG METADATA ARRAY columns have no automatic indexes and do not
support explicit indexes. See [TAG Metadata](/dbms/tables/tag/tag-metadata/) and
[Numeric ARRAY Types](/dbms/sql/types/array/) for details.

Before changing a populated production table, check dependent queries, SDK
column order, and reingestion paths. After ALTER, verify with `DESC ch5_tag_ddl;`
and METADATA queries.

## Drop a TAG table {#drop-a-tag-table}

`DROP TABLE` removes raw data and metadata together. Remove dependent objects
such as ROLLUP in dependency order first. TAG `DROP TABLE ... CASCADE` can also
remove associated ROLLUPs, so do not use it as a routine cleanup default. Check
additional dependency restrictions on custom ROLLUP target tables.

```sql
DROP TABLE ch5_distance_ddl;
DROP TABLE ch5_tag_ddl;
```

See the [DDL Syntax Reference](/dbms/sql/syntax/ddl-syntax/) for exact
properties, supported scope, and DDL.

### Related exercises {#related-exercises}

- [TAG Table Structure and Schema](/dbms/tables/tag/table-structure-schema/)
- [TAG Data Ingestion and Changes](/dbms/tables/tag/data-input-mutation/)
- [TAG Metadata](/dbms/tables/tag/tag-metadata/)
