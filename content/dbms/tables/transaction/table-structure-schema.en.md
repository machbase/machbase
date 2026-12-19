---
type: dbms
title: Design TRANSACTION primary and business keys
weight: 20
toc: true
description: Use automatic IDs alongside external equipment codes, then compare composite keys, uniqueness, empty values, and NULL.
nextstep: tables/transaction/create-alter-drop
aliases:
  - /dbms/rdb-table-usage/table-structure-schema/
  - /dbms-9.0/rdb-table-usage/table-structure-schema/
---

{{< dbms_since "v8.7.0" >}}

When an external system sends pump `ERP-01` twice, both rows describe the same pump even if each
receives a new number. In `ch8_schema`, use a separate internal row ID and external code to prevent
duplicate registration.

| Predicate | Design |
|---|---|
| Assign an automatic number to each new row | Consider [AUTO_INCREMENT](/dbms/sql/syntax/auto-increment-syntax/) on a single integer key |
| Register each external device only once | Apply `NOT NULL` and a [UNIQUE index](/dbms/tables/transaction/index-performance/#unique-index-rdb) to the external code |
| Two plants use the same ID | Use plant and equipment ID together as the key |
| External codes can arrive as empty strings | Check how [empty values and SQL NULL](#empty-values) are stored, then set an input policy |

<a id="rdb-table-design"></a>
<a id="rdb-table-design-design-schema-type-rdb"></a>

<a id="internal-identifiers-and-business-keys-ref"></a>

## Internal identifiers and business keys {#internal-identifiers-and-business-keys}

This example manages an internal number separately from an external device code.

```sql
CREATE TRANSACTION TABLE ch8_schema (
    id            LONG PRIMARY KEY AUTO_INCREMENT,
    external_code VARCHAR(64) NOT NULL,
    device_name   VARCHAR(128) NOT NULL,
    price         DECIMAL(18,2),
    state         JSON,
    updated_at    DATETIME
);
CREATE UNIQUE INDEX ch8_schema_code ON ch8_schema(external_code);

INSERT INTO ch8_schema(external_code, device_name, price, state, updated_at)
VALUES ('ERP-01', 'Pump A', 19900.25, '{"status":"NORMAL"}',
        TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));

SELECT external_code, device_name, price, state->'$.status' AS status
  FROM ch8_schema;
```

The result has one ERP-01 row with price 19900.25 and status NORMAL. The server assigns id. Keep
business logic independent of consecutive, gap-free numbering. For ways to obtain generated numbers,
refer to your SDK and [AUTO_INCREMENT](/dbms/sql/syntax/auto-increment-syntax/).

<a id="primary-key-and-unique-ref"></a>

## PRIMARY KEY and UNIQUE {#primary-key-and-unique}

Define up to one primary key per table. Use `PRIMARY KEY (B, A)` or `CREATE PRIMARY KEY INDEX`
with up to 16 columns in the declared order. Every key column must be non-NULL, and each key combination
must be unique. Column-level and table-level primary key declarations cannot coexist. A composite
primary key cannot use `AUTO_INCREMENT`.

UNIQUE INDEX keys containing NULL are not considered duplicates of other NULL-containing keys. If a
code must exist and be unique, also declare NOT NULL as in the example. Empty strings are another
potential pitfall. Check Machbase empty-string/NULL behavior through the actual input path and
validate required codes during collection.

The SQL below is an optional example of a UNIQUE violation. Run it separately from the successful inserts.

```sql
-- Duplicate external_code makes this fail.
INSERT INTO ch8_schema(external_code, device_name)
VALUES ('ERP-01', 'Duplicate Pump');
```

After the failure, ERP-01 should still have one row. To update on a duplicate, follow the separate [UPSERT](/dbms/tables/transaction/insert-on-duplicate-key-update/) rules.

<a id="choose-data-types-ref"></a>

## Choose data types {#choose-data-types}

| Value | Type choice | What to check |
|---|---|---|
| Identifiers and quantities | SHORT, INTEGER, LONG, and supported unsigned types | Range and reserved NULL values |
| Measurements and approximate values | FLOAT, DOUBLE | Floating-point rounding |
| Money and exact decimals | DECIMAL(M,D), NUMERIC, and other aliases | Precision, scale, and input conversion |
| Codes and names | VARCHAR(n) | Length in bytes, independent of character count |
| Long text and binary data | TEXT/CLOB, BINARY/BLOB | Storage support versus sorting, function, and index support |
| Event/change timestamps | DATETIME | Source time zone and conversion format |
| Network addresses | IPV4, IPV6 | Address format and comparison semantics |
| Additional attributes | JSON | Frequently searched paths and their types |
| Variable-length collections of numbers | Numeric ARRAY | Element type, length, NULL arrays and NULL elements |

Check complete ranges in the [Data Type Dictionary](/dbms/sql/types/) and monetary values
in [DECIMAL](/dbms/sql/types/decimal-numeric-fixed-point/). Do not use DOUBLE for every
monetary column simply because an example does.

<a id="constraints-and-input-validation-ref"></a>

## Constraints and input validation {#constraints-and-input-validation}

TRANSACTION requires at least one user column. LOG’s automatic arrival time and TAG’s METADATA,
BASETIME and BASEDISTANCE are unavailable. Do not assume foreign keys automatically enforce referential
integrity. Include necessary relationship checks in your application and data validation procedures.

The example UNIQUE INDEX does not validate business rules for device names or prices. Define
required values, allowed states, and quantity ranges separately.

```sql
SELECT COUNT(*) AS device_count FROM ch8_schema;
DROP TABLE ch8_schema;
```

The count before cleanup is 1. Continue with [Create, Alter, and Drop](/dbms/tables/transaction/create-alter-drop/) for
schema changes and [Index Design](/dbms/tables/transaction/index-performance/) for query access paths.

## Status and schedule columns {#status-and-schedule-columns}

{{< dbms_since "v9.0.0" >}}

Store local appointments as TIMESTAMP WITHOUT TIME ZONE with a separate region column. Record
fulfillment as a DATETIME instant.

[Type ranges and constraints](/dbms/sql/types/)

## Empty values and SQL NULL {#empty-values}

{{< dbms_since "v9.0.0" >}}

TRANSACTION tables newly created in Machbase 9.0 Standard Edition store zero-length VARCHAR, TEXT,
CLOB, BINARY and BLOB values separately from SQL NULL. An empty value satisfies NOT NULL. A repeated
empty key can violate a UNIQUE constraint.

| Input | New TRANSACTION | Earlier TRANSACTION format, LOG, TAG, LOOKUP, VOLATILE |
|---|---|---|
| CSV `a,` / `a,""` | Length 0 | Cannot store |
| SQL `''` / `NULL` | NULL | NULL |

The SQL literal `''` still means NULL and fails NOT NULL.
An upgrade preserves the existing table and index format.
If you get `ERR-02233`, create a new table, reload from the original files and compare counts and lengths before switching.
Copying stored NULLs cannot recover their original meaning.

[CSV](/dbms/files/read/formats/csv/#empty-load) · [VALIDATE](/dbms/sql/syntax/validate/)
