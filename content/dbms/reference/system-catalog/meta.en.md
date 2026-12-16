---
type: docs
title: '20.3.1 Metadata Table Dictionary'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/system-catalog/meta/
---

{{< dbms_since >}}

Metadata tables use the `M$` prefix and expose Machbase schema information, including table
definitions, columns, indexes, and users. They are read-only and automatically reflect DDL
operations.

In 8.7.0 Standard Edition with multiple databases, joins between catalog-local metadata must use
`DATABASE_ID`, `TABLESPACE_ID`, and the parent object ID together. Logical
`DATABASE_ID` and physical `TABLESPACE_ID` are not interchangeable. For database operation boundaries,
see the [Multiple Database Operations Guide](/dbms/operations-configuration-recovery/multi-database/).


## Find keys and required inputs {#keys90}

{{< dbms_since "v9.0.0" >}}

Use unused names for this example. Each flag in `M$SYS_COLUMNS` is 1 when set. ID is generated,
LABEL is required and NOTE is optional.

```sql
CREATE LOOKUP TABLE doc90_device (
    id LONG PRIMARY KEY AUTO_INCREMENT, label VARCHAR(40) NOT NULL, note VARCHAR(80)
);
CREATE INDEX doc90_label ON doc90_device(label);
SELECT c.name, c.is_primary_key, c.is_not_null, c.is_auto_increment, c.nextval
FROM M$SYS_TABLES t, M$SYS_COLUMNS c
WHERE t.database_id = c.database_id AND t.id = c.table_id
  AND t.name = 'DOC90_DEVICE' AND c.name IN ('ID','LABEL','NOTE')
ORDER BY c.id;
SELECT i.name, i.rdb_kind, k.ordinal_position, k.name
FROM M$SYS_TABLES t, M$SYS_INDEXES i, M$SYS_INDEX_COLUMNS k
WHERE t.database_id = i.database_id AND t.id = i.table_id
  AND i.database_id = k.database_id AND i.table_id = k.table_id
  AND i.id = k.index_id AND t.name = 'DOC90_DEVICE'
ORDER BY i.name, k.ordinal_position;
DROP TABLE doc90_device;
```

`M$SYS_INDEXES.RDB_KIND` returns PRIMARY for the primary key, UNIQUE for a unique index and NULL for an ordinary index. Use this field instead of inferring the kind from the name. `M$SYS_INDEX_COLUMNS.ORDINAL_POSITION` gives composite key order.

IS_PRIMARY_KEY covers every composite key column and the TAG name. IS_NOT_NULL covers explicit
constraints, primary keys, TAG names, BASETIME and SUMMARIZED. A NULL input may request automatic
numbering. The flag applies to the stored value. LOOKUP SEQUENCE does not set the auto-increment
flag.

### TAG metadata tables {#tag90}

```sql
SELECT t.name, x.table_id, x.meta_table_id
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x
WHERE t.database_id = x.database_id AND t.id = x.table_id;
```

`M$SYS_TAG_TABLES` returns one row per TAG table. Inspect `COLUMN_ROLE` in `M$SYS_TAG_COLUMNS` to distinguish user column roles. Include DATABASE_ID in joins across databases.

```sql
SELECT x.table_id, x.column_id, x.meta_column_id, x.column_role
FROM M$SYS_TAG_COLUMNS x
ORDER BY x.table_id, x.column_id;
```

`COLUMN_ID` identifies the original TAG column and `META_COLUMN_ID` its internal counterpart. `TAG_NAME` denotes the sensor name and `METADATA` a user metadata column. Multiple readings can share a sensor name.

## Metadata Tables

| Table | Description |
|------------|------|
| `M$SYS_TABLES` | User-created tables and their types |
| `M$SYS_TABLE_PROPERTY` | Properties applied to tables |
| `M$SYS_COLUMNS` | Table column definitions (type, length, and other attributes) |
| `M$SYS_INDEXES` | Index definitions |
| `M$SYS_INDEX_COLUMNS` | [Index columns and order](#keys90) |
| `M$SYS_TAG_TABLES` | [TAG and META tables](#tag90) |
| `M$SYS_TAG_COLUMNS` | [Source and META columns](#tag90) |
| `M$SYS_TABLESPACES` | Tablespaces |
| `M$SYS_TABLESPACE_DISKS` | Disk paths used by tablespaces |
| `M$SYS_USERS` | Registered users |
| `M$SYS_VIEWS` | SQL text defining views |
| `M$SYS_USER_ACCESS` | User privileges per database and table. For checking DFQ read privileges see [verifying DFQ privileges](/dbms/security-access-control/privileges/#dfq-privilege-verification) |
| `M$RETENTION` | Retention policy information |
| `M$TABLES` | The M$ metadata tables themselves |
| `M$COLUMNS` | Columns of M$ metadata tables |

## M$SYS_TABLES

Lists user-created tables and their types.

| Column | Type | Description |
|--------|------|------|
| `NAME` | VARCHAR | Table name |
| `TYPE` | INTEGER | Table type |
| `ID` | LONG | Table identifier |
| `DATABASE_ID` | LONG | Logical database identifier |
| `TABLESPACE_ID` | LONG | Physical tablespace identifier |
| `USER_ID` | INTEGER | Identifier of the user who created the table |
| `COLCOUNT` | INTEGER | Number of columns |
| `FLAG` | INTEGER | Subtype (1: Tag Data, 2: Rollup, 4: Tag Meta, 8: Tag Stat) |

**TYPE values:**

| Value | Table Type |
|----|------------|
| `0` | Log table |
| `1` | Fixed table |
| `3` | Volatile table |
| `4` | Lookup table |
| `5` | Key Value table |
| `6` | Tag table |
| `7` | View |
| `8` | TRANSACTION table |

## M$SYS_COLUMNS

Lists table column definitions.

| Column | Type | Description |
|--------|------|------|
| `NAME` | VARCHAR | Column name |
| `TYPE` | INTEGER | Column data type |
| `TABLE_ID` | LONG | Parent table identifier |
| `DATABASE_ID` | LONG | Logical database identifier |
| `TABLESPACE_ID` | LONG | Physical tablespace identifier |
| `LENGTH` | INTEGER | Maximum column length |
| `PART_PAGE_COUNT` | INTEGER | Pages per partition |
| `MINMAX_CACHE_SIZE` | LONG | MIN-MAX cache size |
| `DEFAULT_CLOCK` | VARCHAR(31) | {{< dbms_since "v9.0.0" >}} `CURRENT_TIMESTAMP(3)`, `CURRENT_DATE`, `LOCALTIME(6)` |
| `IS_PRIMARY_KEY` | INTEGER | {{< dbms_since "v9.0.0" >}} 1 for a primary key column |
| `IS_NOT_NULL` | INTEGER | {{< dbms_since "v9.0.0" >}} 1 when declared NOT NULL |
| `IS_AUTO_INCREMENT` | INTEGER | {{< dbms_since "v9.0.0" >}} 1 for automatic numbering |
| `NEXTVAL` | LONG | [Meaning by table type](../../../lookup-table-usage/sequence-column/) |

## M$SYS_INDEXES

Lists index definitions.

| Column | Type | Description |
|--------|------|------|
| `NAME` | VARCHAR | Index name |
| `TYPE` | INTEGER | Index type |
| `TABLE_ID` | LONG | Parent table identifier |
| `DATABASE_ID` | LONG | Logical database identifier |
| `TABLESPACE_ID` | LONG | Physical tablespace identifier |
| `COLCOUNT` | INTEGER | Number of index columns |
| `RDB_KIND` | VARCHAR | {{< dbms_since "v9.0.0" >}} PRIMARY, UNIQUE, NULL |
| `MAX_LEVEL` | INTEGER | Maximum LSM level |

## M$SYS_USERS

Lists registered users.

| Column | Type | Description |
|--------|------|------|
| `USER_ID` | INTEGER | User identifier |
| `NAME` | VARCHAR | Username |
| `PWD_POLICY_LEVEL` | INTEGER | Password policy level |
| `VALID_BEFORE` | VARCHAR | Account validity period |

## M$RETENTION

Lists retention policy information.

| Column | Type | Description |
|--------|------|------|
| `POLICY_NAME` | VARCHAR | Policy name |
| `DURATION` | LONG | Retention period in seconds |
| `INTERVAL` | LONG | Deletion interval in seconds |

## SQL Examples

```sql
-- List all tables, including their types
SELECT name, type, colcount
  FROM m$sys_tables
 ORDER BY name;

-- List Tag tables only (type = 6)
SELECT name FROM m$sys_tables WHERE type = 6;

-- List columns of a specific table
SELECT c.name AS col_name, c.type AS col_type, c.length
  FROM m$sys_columns c
  JOIN m$sys_tables  t
    ON c.database_id = t.database_id
   AND c.tablespace_id = t.tablespace_id
   AND c.table_id = t.id
 WHERE t.name = 'SENSOR_TAG'
 ORDER BY c.id;

-- List indexes of a specific table
SELECT i.name AS idx_name, i.type AS idx_type, i.colcount
  FROM m$sys_indexes i
  JOIN m$sys_tables  t
    ON i.database_id = t.database_id
   AND i.tablespace_id = t.tablespace_id
   AND i.table_id = t.id
 WHERE t.name = 'SENSOR_TAG';

-- Check the columns that make up an index
SELECT ic.name AS col_name, ic.index_type
  FROM m$sys_index_columns ic
  JOIN m$sys_indexes i ON ic.index_id = i.id
  JOIN m$sys_tables  t ON i.table_id = t.id
 WHERE t.name = 'SENSOR_TAG';

-- Check tablespace disk paths
SELECT ts.name AS tbs_name, d.path, d.io_thread_count
  FROM m$sys_tablespace_disks d
  JOIN m$sys_tablespaces ts ON d.tablespace_id = ts.id;

-- List users
SELECT user_id, name, pwd_policy_level, valid_before
  FROM m$sys_users;

-- List retention policies
SELECT * FROM m$retention;
```

> Metadata tables are read-only. `INSERT`, `UPDATE`, and `DELETE` return errors. Use DDL such as `CREATE TABLE`, `ALTER TABLE`, and `DROP TABLE` to change schemas.

## Find source columns of TAG indexes {#tag-join90}

{{< dbms_since "v9.0.0" >}}

Run as SYS in MACHBASEDB. Resolve internal tables by ID. Filter USER_ID as well if different owners
have objects with the same name.

```sql
CREATE LOOKUP TABLE MB90_meta_device (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    label VARCHAR(40) NOT NULL,
    note VARCHAR(80)
);
CREATE INDEX MB90_meta_label ON MB90_meta_device(label);
CREATE TAG TABLE MB90_meta_sensor (
    name VARCHAR(32) PRIMARY KEY,
    tm DATETIME BASETIME,
    value DOUBLE SUMMARIZED
) METADATA (site VARCHAR(20));
SELECT t.name, m.name
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x, M$SYS_TABLES m
WHERE t.database_id = x.database_id AND t.id = x.table_id
  AND m.database_id = x.database_id AND m.id = x.meta_table_id
  AND t.database_name = 'MACHBASEDB' AND t.name = 'MB90_META_SENSOR';
```

```sql
INSERT INTO MB90_meta_device(label) VALUES ('Temperature');
SELECT id, label, note FROM MB90_meta_device ORDER BY id;
```

The generated ID is 1 and NOTE is NULL.

```sql
SELECT c.name, x.column_role, i.name, k.ordinal_position
FROM M$SYS_TABLES t, M$SYS_TAG_COLUMNS x, M$SYS_COLUMNS c,
     M$SYS_INDEXES i, M$SYS_INDEX_COLUMNS k
WHERE t.database_id = x.database_id AND t.id = x.table_id
  AND c.database_id = x.database_id AND c.table_id = x.table_id
  AND c.id = x.column_id
  AND i.database_id = x.database_id AND i.table_id = x.meta_table_id
  AND k.database_id = i.database_id AND k.table_id = i.table_id
  AND k.index_id = i.id AND k.col_id = x.meta_column_id
  AND t.database_name = 'MACHBASEDB' AND t.name = 'MB90_META_SENSOR'
ORDER BY c.id, i.name, k.ordinal_position;
```

| name | column_role | ordinal_position |
|---|---|---|
| NAME | TAG_NAME | 1 |
| SITE | METADATA | 1 |

Time, measurements and internal control columns are outside this mapping. Many readings can share a
sensor name. META key uniqueness only applies to metadata. Check every composite index column in
one-based order. Include DATABASE_ID and TABLE_ID because multiple Cluster indexes may have INDEX_ID
zero.

```sql
DROP TABLE MB90_meta_sensor;
DROP TABLE MB90_meta_device;
```

### Existing applications

No data conversion is required. Existing column order and FLAG values remain intact. Select columns
by name to tolerate additional attributes. JDBC and ODBC read the new fields on Native 4.0.5 and use
the legacy lookup on 4.0.4. `getPrimaryKeys()` and `SQLPrimaryKeys()` report the TAG name as a
logical key.

| FLAG | PRIMARY KEY | NOT NULL | AUTO_INCREMENT | TAG_NAME |
|---|---|---|---|---|
| 8.x | `0x00400000` | `0x00800000` | `0x00100000` | `0x08000000` |
