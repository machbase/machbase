---
type: dbms-v2
title: Create, alter, and drop tables
weight: 110
toc: true
description: Define column roles and constraints in CREATE TABLE, then check how ALTER affects existing rows and dependent objects.
original: /dbms/reference/sql/syntax/ddl-syntax/
---

{{< dbms_since "v8.5.0" >}} In the 8.5 series, `CREATE TABLE` without a table type creates a LOG table. Specify the table type in SQL shared with later versions. See the [DDL reference](/dbms-8.5/sql-reference/ddl/).

Before creating a table, [choose the table type](#table-types). After the column definitions, add metadata, automatic rollups, table properties, and a tablespace in the required order. Before changing an existing object, check the applications and dependent objects with the [schema change checklist](/dbms-v2/operations/admin/checklist-schema-alter/).

| Task | DDL to use | Check after execution |
|---|---|---|
| Create a table | [CREATE TABLE](#create-table) | Column names and order, data types, and primary key |
| Add, alter, or drop columns | [ALTER TABLE](#alter-table) | Values in existing and newly inserted rows |
| Remove all rows and keep the definition | [TRUNCATE TABLE](#truncate-table) | Verify that the table exists and contains zero rows |
| Drop the table itself | [DROP TABLE](#drop-table) | Check the target and related objects before dropping it |

Ordinary users need the appropriate [privileges](/dbms-v2/operations/security/privileges/#database-privileges) on the current database. For instance, `GRANT CREATE ON DATABASE database_name TO user_name;` grants creation rights. `GRANT DDL ON DATABASE database_name TO user_name;` grants rights to create and drop objects. Check `ALTER` privileges separately for modifications.

> **Before you run DDL** In 9.0, DDL may [commit preceding work](#ddl-and-prior-commits) before execution.
> The examples are independent statements. Use a practice database whose object names do not overlap with production tables.
> Run `DROP` or `TRUNCATE` only after backing up any data and definitions you need.

## CREATE TABLE {#create-table}

{{< sql_syntax name="create-table" >}}

```text
create_table_stmt ::=
    'CREATE' [ table_type ] 'TABLE' ['IF NOT EXISTS'] table_name
    '(' column_def ( ',' column_def )* [ ',' table_primary_key ] ')'
    [ 'METADATA' '(' meta_column ( ',' meta_column )* ')' ]
    [ 'WITH ROLLUP' [ '(' start_unit ')' ] [ 'EXTENSION' ] ]
    [ table_property_list ]
    [ 'TABLESPACE' tablespace_name ]

table_type ::= 'LOG' | 'TAG' | 'VOLATILE' | 'LOOKUP' | 'TRANSACTION' | 'TXN'
-- Omitting table_type creates a TRANSACTION table.

table_primary_key ::= 'PRIMARY KEY' '(' column_name ( ',' column_name )* ')'

column_def ::= column_name column_type
               [ 'PROPERTY' '(' column_property_list ')' ]
               [ column_role ] [ 'NOT NULL' ] [ 'DEFAULT' value ]

column_role ::= 'PRIMARY KEY' [ 'AUTO_INCREMENT' ]
              | 'AUTO_INCREMENT' [ 'PRIMARY KEY' ]
              | column_axis | 'SUMMARIZED'

meta_column ::= column_name column_type
                [ 'INDEX' '(' json_path ( ',' json_path )* ')' ]
                [ 'LOWER LIMIT' | 'UPPER LIMIT' ] [ 'NOT NULL' ]

decimal_type ::= ( 'DECIMAL' | 'NUMERIC' | 'DEC' | 'FIXED' | 'NUMBER' )
                 [ '(' precision [ ',' scale ] ')' ]

array_type ::= ( 'SHORT' | 'INT16' | 'USHORT' | 'UINT16'
               | 'INTEGER' | 'INT' | 'INT32' | 'UINTEGER' | 'UINT32'
               | 'LONG' | 'INT64' | 'ULONG' | 'UINT64'
               | 'FLOAT' | 'DOUBLE' | decimal_type )
             '[' cardinality ']'

column_axis ::= 'BASETIME' | 'BASE TIME' | 'BASE DISTANCE' | 'BASEDISTANCE'

column_property_list ::=
    ( 'MINMAX_CACHE_SIZE' '=' number
    | 'PART_PAGE_COUNT'   '=' number
    | 'PAGE_VALUE_COUNT'  '=' number
    | 'MAX_CACHE_PART_COUNT' '=' number
    | 'SEQUENCE' '=' number )
    ( ',' column_property_list )*

table_property_list ::=
    ( 'TAG_PARTITION_COUNT'           '=' number
    | 'TAG_DATA_PART_SIZE'            '=' number
    | 'TAG_STAT_ENABLE'               '=' ( '0' | '1' )
    | 'TAG_DUPLICATE_CHECK_DURATION'  '=' number
    | 'VARCHAR_FIXED_LENGTH_MAX'      '=' number )
    ( ',' table_property_list )*
```

The syntax above shows where column properties go. Valid combinations depend on the table and data type.

- Place `PROPERTY` immediately after the type. Specify `PRIMARY KEY`, the axis, and `SUMMARIZED` on separate columns.
- Auto-numbered columns must meet the [AUTO_INCREMENT type and key restrictions](/dbms-v2/sql/syntax/auto-increment-syntax/).
- In `CREATE TABLE`, you cannot attach `DEFAULT` to a numeric array declaration or to `DECIMAL(p,s)` with both arguments specified. The rules differ for `DEFAULT` when [adding an array column](#array-add-column-support).
- On a TAG table, `WITH ROLLUP (SEC)` automatically creates [second, minute, and hour aggregates](/dbms-v2/tables/rollup/create-delete-rollup/). Place the rollup clause after metadata and before table properties such as `TAG_PARTITION_COUNT`.

Table-level primary keys apply to Standard Edition TRANSACTION tables. A table can have one primary key. `PRIMARY KEY (B, A)` and `CREATE PRIMARY KEY INDEX` support up to 16 columns in the specified order. All key columns must be non-NULL and the key combination must be unique. Use either a column-level or table-level declaration. `AUTO_INCREMENT` requires a single-column key.

### Table types {#table-types}

{{< dbms_version_status "changed" "v8.7.0" >}} When `CREATE TABLE` omits the type, it creates a LOG table in 8.5 and a TRANSACTION table from 8.7.0 onward.
Use `CREATE LOG TABLE` explicitly in scripts that create LOG tables across versions.

| Keyword | Description |
|--------|------|
| (omitted) | **TRANSACTION** — Relational data and transactions |
| `LOG` | **LOG tables** store time-series log data. They favor INSERT operations and do not support general UPDATE. |
| `TAG` | **TAG tables** store a tag name, a time axis (`BASETIME`) or distance axis (`BASEDISTANCE`), and readings. |
| `LOOKUP` | **LOOKUP tables** reside in memory, require a PRIMARY KEY, and support full DML. |
| `VOLATILE` | **VOLATILE tables** reside in memory and lose their data on restart. A PRIMARY KEY is optional. |
| `TRANSACTION`, `TXN` | **TRANSACTION** — Full and abbreviated names create the same type |

In 9.0, `CREATE TABLE` with no type, `CREATE TRANSACTION TABLE`, and `CREATE TXN TABLE` all create TRANSACTION tables. TRANSACTION tables are available on Standard Edition. For a LOG table, use `CREATE LOG TABLE`.

All table types support `DECIMAL`. Precision is `1–65`, scale is `0–30`, and scale cannot exceed precision. See [DECIMAL and NUMERIC](/dbms-v2/sql/types/decimal-numeric-fixed-point/).

Machbase DBMS 9.0 `ARRAY` specifies an upper bound from `1..65536` after a numeric element type. For
supported types and table-specific restrictions, see
[Numeric ARRAY Types](/dbms-v2/sql/types/array/).

### Examples {#examples}

You may run just one table type example. If `tag` exists, `IF NOT EXISTS` skips creation. Use `DESC tag;` in machsql to check that the table has the columns and types you expect.

```sql
-- Create a LOG table with the explicit LOG keyword.
CREATE LOG TABLE sensor_log (
    id      INTEGER,
    name    VARCHAR(64),
    value   DOUBLE,
    status  VARCHAR(20)
);

-- TAG with a time axis. Set SUMMARIZED on the rollup value column.
CREATE TAG TABLE tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- TAG table with metadata and properties
CREATE TAG TABLE sensors (
    name     VARCHAR(40) PRIMARY KEY,
    time     DATETIME BASETIME,
    value    DOUBLE SUMMARIZED
) METADATA (
    location VARCHAR(100),
    unit     VARCHAR(20)
) TAG_PARTITION_COUNT = 4;

-- LOOKUP table (PRIMARY KEY required)
CREATE LOOKUP TABLE devices (
    device_id  VARCHAR(40) PRIMARY KEY,
    ip         IPV4,
    status     VARCHAR(20)
);

-- VOLATILE table
CREATE VOLATILE TABLE cache_data (
    id    INTEGER PRIMARY KEY,
    value DOUBLE
);

-- Fixed-point column in a TRANSACTION table
CREATE TRANSACTION TABLE invoice (
    id      LONG PRIMARY KEY,
    amount  DECIMAL(18,2),
    tax     NUMERIC(18,4)
);

-- Use IF NOT EXISTS
CREATE TAG TABLE IF NOT EXISTS tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- NOT NULL constraint
CREATE TABLE required_value (
    c1 INTEGER NOT NULL,
    c2 VARCHAR(200)
);
```

### Predefined system columns {#predefined-system-columns}

The following system columns are provided.

| Column | Type | Description |
|------|------|------|
| `_ARRIVAL_TIME` | DATETIME | Row insertion time in LOG tables, used as the reference for `DURATION` queries |
| `_RID` | LONG | Unique row identifier in LOG tables and internal TAG data tables. Users cannot assign it directly. |

---

## DROP TABLE {#drop-table}

{{< sql_syntax name="drop-table" >}}

```text
drop_table_stmt ::= 'DROP TABLE' [ 'IF EXISTS' ] table_name [ 'CASCADE' ]
```

Dropping a table removes its definition, rows, and indexes. `IF EXISTS` suppresses only the error for an absent table. On TAG tables, `CASCADE` can [delete associated rollups](/dbms-v2/tables/tag/create-alter-drop/#drop-a-tag-table) too. A query in another session can prevent the drop, so [check the locks](#ddl-concurrency-and-locks).

The next example removes `sensor_log`, which you need for the `ALTER TABLE` and `TRUNCATE TABLE` exercises below. Run it only after completing those exercises.

```sql
DROP TABLE sensor_log;
```

---

## ALTER TABLE {#alter-table}

{{< sql_syntax name="alter-add" >}}

{{< sql_syntax name="alter-drop" >}}

{{< sql_syntax name="rename" >}}

`ALTER TABLE` changes a table schema. Available subclauses depend on table type. TRANSACTION supports
`ADD COLUMN`, `DROP COLUMN`, `RENAME COLUMN`, and `RENAME TO`. Use `METADATA ADD COLUMN` and `METADATA DROP COLUMN` for TAG metadata columns.

### ADD COLUMN {#add-column}

```text
alter_table_add_stmt ::=
    'ALTER TABLE' table_name [ 'METADATA' ] 'ADD COLUMN'
    '(' column_name column_type [ 'LOWER LIMIT' | 'UPPER LIMIT' ]
        [ 'DEFAULT' value ] [ 'PROPERTY' '(' column_property_list ')' ] ')'
```

The position of `PROPERTY` changes here. In `ADD COLUMN` it follows the default value. `LOWER LIMIT` and `UPPER LIMIT` apply only to TAG limit metadata. Prepare `product_master` as a TRANSACTION table and `sensor_tag` as a TAG table separately. The `sensor_log` examples work even before you insert data into the [LOG table](#examples) above. If you just dropped `sensor_log`, start again at `CREATE LOG TABLE`.

```sql
-- Add a column
ALTER TABLE sensor_log ADD COLUMN (quality FLOAT);

-- Add a TRANSACTION column
ALTER TABLE product_master ADD COLUMN (stock_qty INTEGER DEFAULT 0);

-- Add columns with defaults
ALTER TABLE sensor_log ADD COLUMN (flag INTEGER DEFAULT 0);
ALTER TABLE sensor_log ADD COLUMN (tag_ip IPV4 DEFAULT '192.168.0.1');

-- Add an ARRAY column with DEFAULT
ALTER TABLE sensor_log
    ADD COLUMN (channels INT32[3] DEFAULT [1, NULL, 3]);

-- Add a TAG METADATA ARRAY column
ALTER TABLE sensor_tag METADATA
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);
```

An array declared as `DECIMAL(p)[n]` uses a scale of 0. The number of elements in an ARRAY DEFAULT must stay within the declared upper bound. An invalid element type, cardinality, precision, or scale, a nested or multidimensional declaration, or a DEFAULT exceeding that limit causes the entire statement to fail. No columns are partially created.

#### ARRAY ADD COLUMN support {#array-add-column-support}

| Edition | Table or column area | Supported | Explicit DEFAULT for existing rows |
|---|---|:---:|---|
| Standard | LOG | O | Applied |
| Standard | VOLATILE | O | Ignored. The entire array is NULL. |
| Standard | LOOKUP | O | Applied |
| Standard | TRANSACTION | O | Applied |
| Standard | TAG METADATA | O | Applied |
| Standard | Ordinary TAG DATA columns | X | - |
| Cluster | LOG | O | Applied |
| Cluster | Other tables or TAG METADATA | X | - |

With `DEFAULT` omitted, the new array column is NULL as a whole on existing rows in every supported table. That differs from an array with one NULL element, such as `[NULL]`. You can declare a regular ARRAY column in TAG DATA at `CREATE TABLE` time but cannot add it with ALTER. See [Numeric arrays](/dbms-v2/sql/types/array/) for element types and NULL handling.

### DROP COLUMN {#drop-column}

```text
alter_table_drop_stmt ::=
    'ALTER TABLE' table_name [ 'METADATA' ]
    'DROP COLUMN' '(' column_name ')'
```

Dropping a column also removes its existing values. Drop only the columns you added above.

```sql
ALTER TABLE sensor_log DROP COLUMN (quality);
ALTER TABLE product_master DROP COLUMN (stock_qty);
ALTER TABLE sensor_log DROP COLUMN (channels);
ALTER TABLE sensor_tag METADATA DROP COLUMN (limits);
```

### RENAME COLUMN {#rename-column}

```text
alter_table_column_rename_stmt ::=
    'ALTER TABLE' table_name 'RENAME COLUMN' old_column_name 'TO' new_column_name
```

```sql
ALTER TABLE sensor_log RENAME COLUMN status TO device_status;
ALTER TABLE product_master RENAME COLUMN name TO product_name;
```

### MODIFY COLUMN {#modify-column}

```text
alter_table_modify_stmt ::=
    'ALTER TABLE' table_name 'MODIFY COLUMN'
    ( '(' column_name 'VARCHAR' '(' new_size ')' ')'
    | column_name ( 'NOT NULL' [ 'CHECK' | 'NOCHECK' ] | 'NULL'
                  | 'SET' 'MINMAX_CACHE_SIZE' '=' value ) )
```

The length-extension and MINMAX examples below target LOG. Existing VARCHAR length can be increased,
but not decreased, and other types cannot be converted to VARCHAR. The new LOG length cannot exceed
32,767 bytes. MINMAX_CACHE_SIZE applies to supported fixed-length LOG columns, not variable-length
columns such as VARCHAR/TEXT.

In LOG, NOT NULL without an option checks existing rows. NOCHECK only skips that check. It does not
fill existing NULL values. NULL removes the constraint. Do not apply this entire scope to TAG. Check
[TAG Column Changes](/dbms-v2/tables/tag/create-alter-drop/). TRANSACTION does not support `MODIFY COLUMN`.

```sql
-- Increase VARCHAR length (decreasing is unsupported)
ALTER TABLE sensor_log MODIFY COLUMN (name VARCHAR(128));

-- Add NOT NULL
ALTER TABLE sensor_log MODIFY COLUMN id NOT NULL;

-- Remove NOT NULL
ALTER TABLE sensor_log MODIFY COLUMN id NULL;

-- Change MINMAX_CACHE_SIZE
ALTER TABLE sensor_log MODIFY COLUMN id SET MINMAX_CACHE_SIZE = 10240;
```

### RENAME TO {#rename-to}

```text
alter_table_rename_stmt ::=
    'ALTER TABLE' table_name 'RENAME TO' new_name
```

```sql
-- Supported for TRANSACTION tables
ALTER TABLE product_master RENAME TO product_catalog;
```

### ADD / DROP RETENTION {#add--drop-retention}

For retention assignment/detachment, see [RETENTION Syntax](/dbms-v2/sql/syntax/retention-syntax/).

---

## TRUNCATE TABLE {#truncate-table}

{{< sql_syntax name="truncate" >}}

```text
truncate_table_stmt ::= 'TRUNCATE TABLE' table_name
```

Remove all rows and keep the table definition. The operation can fail if another session is querying the table. If a delete may need to be undone on a 9.0 TRANSACTION table, run [DELETE](/dbms-v2/sql/syntax/dml-syntax/#delete) inside a transaction.

```sql
TRUNCATE TABLE sensor_log;
```

---

## CREATE INDEX {#create-index}

For index types, table support, JSON paths, and properties, see [INDEX Syntax](/dbms-v2/sql/syntax/index-syntax/).

---

## DROP INDEX {#drop-index}

For drop syntax and restrictions, see [INDEX Syntax](/dbms-v2/sql/syntax/index-syntax/#drop-index).

---

## CREATE TABLESPACE {#create-tablespace}

```text
create_tablespace_stmt ::=
    'CREATE TABLESPACE' tablespace_name 'DATADISK' datadisk_list

datadisk_list ::= data_disk ( ',' data_disk )*

data_disk ::= disk_name
    '(' 'DISK_PATH' '=' '"' path '"'
        [ ',' 'PARALLEL_IO' '=' number ]
    ')'
```

```sql
-- Single-disk tablespace
CREATE TABLESPACE tbs1 DATADISK disk1 (DISK_PATH="tbs1_disk1");

-- Configure parallel I/O
CREATE TABLESPACE tbs2 DATADISK disk1 (DISK_PATH="tbs2_disk1", PARALLEL_IO = 5);

-- Multiple disks
CREATE TABLESPACE tbs3
  DATADISK disk1 (DISK_PATH="tbs3_d1", PARALLEL_IO = 10),
           disk2 (DISK_PATH="tbs3_d2"),
           disk3 (DISK_PATH="tbs3_d3");
```

---

## DROP TABLESPACE {#drop-tablespace}

```text
drop_tablespace_stmt ::= 'DROP TABLESPACE' tablespace_name
```

```sql
DROP TABLESPACE tbs1;
```

A tablespace cannot be dropped while it contains objects.

---

## CREATE ROLLUP {#create-rollup}

For basic, conditional, and Custom ROLLUP syntax, see [ROLLUP Syntax](/dbms-v2/sql/syntax/rollup-syntax/).

---

## DROP ROLLUP {#drop-rollup}

For deletion syntax, see [ROLLUP Syntax](/dbms-v2/sql/syntax/rollup-syntax/#drop-rollup).

---

## ALTER ROLLUP {#alter-rollup}

For start, stop, force, and interval changes, see [ROLLUP Syntax](/dbms-v2/sql/syntax/rollup-syntax/#alter-rollup).

---

## CREATE RETENTION {#create-retention}

For creation and table assignment, see [RETENTION Syntax](/dbms-v2/sql/syntax/retention-syntax/).

---

## DROP RETENTION {#drop-retention}

For deletion syntax and detachment order, see [RETENTION Syntax](/dbms-v2/sql/syntax/retention-syntax/#drop-retention).

---

<a id="ddl-concurrency"></a>

## DDL concurrency and locks {#ddl-concurrency-and-locks}

Machbase 8.7.0 Standard Edition coordinates DDL at object level for independent objects. DDL
creating or changing differently named LOG, TAG, VOLATILE, LOOKUP, and TRANSACTION tables in the
same database can therefore proceed concurrently.

| Edition | DDL on independent objects | Conflict scope | Conflict wait setting |
|---------|-----------------|-----------|-------------------|
| Standard | Can proceed concurrently | Same object and directly related objects | `DDL_LOCK_TIMEOUT` |
| Cluster | Serialized under existing policy | Catalog scope | `DDL_LOCK_TIMEOUT` unavailable |

Even concurrently started DDL on independent objects can share work such as metadata processing and
storage I/O. Throughput scaling with client count and simultaneous completion of all DDL are not
guaranteed.

### Conflicting objects {#conflicting-objects}

| Concurrent operations | Behavior |
|----------------|------|
| Independent tables with different names | Can proceed concurrently regardless of table type |
| Same object or object name | One DDL statement proceeds. The other waits or returns an error. |
| Table alter/drop and its index DDL | Treated as related objects |
| View DDL and alter/drop of its referenced table | Treated as related objects |
| TAG alter/drop and its ROLLUP/RETENTION DDL | Treated as related objects |
| `DROP VIEW`, `CREATE OR REPLACE VIEW`, system-wide DDL | Can serialize at broader scope |

Table names share one namespace across table types. Concurrent LOG and TAG creation with the same
name creates only one of them.

### DDL lock wait time {#ddl-lock-wait-time}

In Standard Edition, `DDL_LOCK_TIMEOUT` sets the wait for conflicting DDL locks in seconds.

| Value | Behavior |
|---:|------|
| `0` | Immediately return `ERR-02031: Resource busy (<object>)` without waiting |
| Positive | Wait up to the specified time. Failure to acquire the lock returns `ERR-02031`. |

The parentheses in the error identify a representative conflicting object. Broad-scope conflicts can
show `DDL` instead of an object name.

The default is `0` and the range is 0–`1000000`. Change the current session value as follows.

```sql
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;
```

Wait time does not restart at each lock stage of one DDL statement. After locking, objects and
dependencies are checked again, so preceding DDL can cause ordinary errors such as `already exists` or
`table not found`.

`DDL_LOCK_TIMEOUT` limits only the wait for a DDL lock. It does not cap total SQL execution time. An active DDL statement keeps the value in effect when it started. A change through `ALTER SESSION` applies starting with the next DDL statement. The setting introduced in 8.7.0 did not change commit behavior. The [implicit commit](#ddl-and-prior-commits) in 9.0 is independent of lock wait settings.

| Setting | Unit | Limit target |
|------|------|-----------|
| `DDL_LOCK_TIMEOUT` | Seconds | Standard Edition DDL lock waits |
| `SESSION_QUERY_TIMEOUT_SEC` / `QUERY_TIMEOUT` | Seconds | Query execution and response waits |
| `TRANSACTION_BUSY_TIMEOUT_MS` | ms | {{< dbms_version_status "unsupported" "v9.0.0" >}} 8.7 retryable TRANSACTION write conflicts. |

---

## Related documentation {#related-documentation}

- [Table Types](/dbms-v2/schema-design/) — Characteristics and usage of LOG, TAG, LOOKUP, VOLATILE, and TRANSACTION
- [TAG Table ROLLUP](/dbms-v2/tables/rollup/create-delete-rollup/) — ROLLUP creation and operation
- [GRANT/REVOKE](/dbms-v2/sql/syntax/user-auth-syntax/#grant-revoke) — DDL privileges
- [ALTER SESSION](/dbms-v2/sql/syntax/system-session-alter-syntax/#alter-session) — Current-session DDL lock wait settings
- [Schema Change Checklist](/dbms-v2/operations/admin/checklist-schema-alter/) — Operational DDL and conflict handling

## DDL and prior commits {#ddl-and-prior-commits}

{{< dbms_version_status "changed" "v9.0.0" >}}

The commit rule covers CREATE, ALTER, DROP, TRUNCATE, index and view DDL, accounts, GRANT, REVOKE,
database and tablespace DDL and supported ROLLUP and RETENTION changes. DELETE on a TRANSACTION
table can be rolled back. TRUNCATE is committed.

[Check the committed rows](/dbms-v2/tables/transaction/transaction/#ddl90)

## Date and time defaults {#date-and-time-defaults}

{{< dbms_since "v9.0.0" >}}

| Type | DEFAULT examples |
|---|---|
| BOOLEAN | `TRUE`, `FALSE` |
| DATE | `CURRENT_DATE`, `UTC_DATE()` |
| TIME | `LOCALTIME`, `UTC_TIME(3)` |
| DATETIME | `CURRENT_TIMESTAMP`, `NOW()` |
| TIMESTAMP WITHOUT TIME ZONE | `LOCALTIMESTAMP`, `UTC_TIMESTAMP()` |

Omit a column from the INSERT list to use its default. An explicit NULL stays NULL in a nullable
column. Local timestamps do not accept constant defaults.
[Example](/dbms-v2/schema-design/schema-objects-definition/#schedule)

## Preparing and executing DDL {#preparing-and-executing-ddl}

{{< dbms_version_status "changed" "v9.0.0" >}}

`SQLPrepare` and `MachPrepare` do not commit. Object and permission checks may be deferred. A statement prepared outside a transaction still commits prior work when `SQLExecute`, `MachExecute` or direct execution runs covered DDL inside BEGIN.

ALTER SESSION, ALTER SYSTEM, EXPLAIN, backup, restore, MOUNT, UMOUNT, index completion waits and
transaction control retain their own execution and edition rules outside this commit policy.

[Recovery by stage](/dbms-v2/tables/transaction/transaction/#ddl-outcome)

### Clock defaults for existing and new rows {#clock-defaults-for-existing-and-new-rows}

Run this in an empty Standard Edition practice database. The first row uses every default, while the second explicitly sets `created_at` to NULL. Compare results within the same transaction. `DEFAULT SYSDATE` is also available. You cannot use `STATEMENT_TIMESTAMP()`, `CLOCK_TIMESTAMP()`, or arbitrary arithmetic expressions as dynamic defaults.

```sql
CREATE TRANSACTION TABLE MB90_audit_clock (
    id INTEGER PRIMARY KEY,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP(3),
    local_day DATE DEFAULT CURRENT_DATE,
    local_tm TIME(6) DEFAULT LOCALTIME(6)
);
BEGIN;
INSERT INTO MB90_audit_clock(id) VALUES (1);
INSERT INTO MB90_audit_clock(id, created_at) VALUES (2, NULL);
SELECT id, created_at = CURRENT_TIMESTAMP(3) AS same_ts,
       local_day = CURRENT_DATE AS same_day,
       local_tm = LOCALTIME(6) AS same_tm
FROM MB90_audit_clock ORDER BY id;
COMMIT;
```

| ID | SAME_TS | SAME_DAY | SAME_TM | Reason |
|---:|---|---|---|---|
| 1 | True | True | True | Omitted columns use the same reference time |
| 2 | NULL | True | True | Set `created_at` to NULL explicitly |

This separate exercise compares the default timestamps of two rows inserted by one `INSERT ... SELECT`.

```sql
CREATE TRANSACTION TABLE MB90_ck45 (
    id INTEGER PRIMARY KEY, ts DATETIME DEFAULT NOW()
);
INSERT INTO MB90_ck45(id) SELECT 1 UNION ALL SELECT 2;
SELECT COUNT(*), COUNT(DISTINCT ts) FROM MB90_ck45;
DROP TABLE MB90_ck45;
```

The INSERT SELECT produces two rows with one distinct timestamp. Use an explicit transaction if separate Execute calls need to share the same reference time.

```sql
ALTER TABLE MB90_audit_clock ADD COLUMN (
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO MB90_audit_clock(id) VALUES (3);
SELECT id, created_at, updated_at FROM MB90_audit_clock ORDER BY id;
SELECT c.name, c.default_clock
FROM M$SYS_COLUMNS c, M$SYS_TABLES t
WHERE t.id = c.table_id AND t.database_id = c.database_id
  AND t.name = 'MB90_AUDIT_CLOCK' AND c.default_clock IS NOT NULL
ORDER BY c.id;
DROP TABLE MB90_audit_clock;
```

The first two rows get a single ALTER-time value. Row 3 uses insertion time. Restarting or updating
does not recompute it. `M$SYS_COLUMNS.DEFAULT_CLOCK` reports the expression and precision.
