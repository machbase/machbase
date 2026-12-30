---
type: dbms
title: "M$SYS · Tables, indexes and stages"
weight: 10
toc: true
description: "Check the database and owner, then look up input columns, composite key order, TAG attributes, and retention policies."
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/system-catalog/meta/
---

{{< dbms-lookup "Find a table or column" "Try M$SYS_INDEXES or IS_NOT_NULL" >}}

If your collector cannot find a column in `SENSOR_TAG`, check the connected database and table owner first. Another database might contain a table with the same name, or the application and operator might use different accounts. This 9.0 example **reads definitions only**. Replace `SENSOR_TAG` with your actual table name.

```sql
SELECT database_name, user_id, name, type
FROM m$sys_tables
WHERE name = 'SENSOR_TAG'
ORDER BY database_id, user_id;
```

| Result | Check next |
|---|---|
| 0 rows | Check the current database, object name and query privileges. Zero rows is expected if you have not created the practice table yet. |
| Multiple rows with the same name | Narrow the results using `DATABASE_NAME` and `USER_ID`. Keep tables with the same name under different owners separate. |
| TYPE is 6 | See [Linking metadata tables](#tag90) to locate the TAG measurement columns and current attributes separately. |
| Unsure whether to supply a value for ID | See [Keys and automatic numbering](#keys90) or [Inspect an existing table](#read-existing-keys). |

{{< dbms_since >}}

`M$` metadata tables are read-only catalogs that reflect DDL. In Standard from 8.7, if you use multiple databases, match the shared `DATABASE_ID`, `TABLESPACE_ID` and parent object IDs across catalogs. Logical database IDs and physical tablespace IDs are not interchangeable. See [Connection scope across databases](/dbms/operations/admin/multi-database/) to verify the current database.

## Find keys and required inputs {#keys90}

{{< dbms_since "v9.0.0" >}}

A value of 1 for any of the three flags in `M$SYS_COLUMNS` means the property is set. This **standalone exercise creates a table and an index, then drops that table**. To inspect an existing database, use the [read-only example](#read-existing-keys). Run the following steps in order in a practice database without `DOC90_DEVICE` or `DOC90_LABEL`. If creation fails, do not run `DROP TABLE`.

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

| Column | Primary key | NOT NULL | Automatic numbering | When inserting |
|---|---:|---:|---:|---|
| `ID` | 1 | 1 | 1 | Omit to generate a number. |
| `LABEL` | 0 | 1 | 0 | Required because this definition has no default. |
| `NOTE` | 0 | 0 | 0 | Optional |

`IS_NOT_NULL` constrains the stored value. To decide which columns your application may omit, also check for automatic numbering, defaults and current-time defaults.

`M$SYS_INDEXES.RDB_KIND` returns PRIMARY for the primary key, UNIQUE for a unique index and NULL for an ordinary index. Use this field instead of inferring the kind from the name. `M$SYS_INDEX_COLUMNS.ORDINAL_POSITION` gives composite key order.

IS_PRIMARY_KEY is 1 for every component of a composite key and for the TAG name. IS_NOT_NULL includes primary keys, TAG names, BASETIME and SUMMARIZED as well as explicit constraints. Supplying NULL for an auto-increment column can generate a number because this constraint applies to the stored value. A LOOKUP SEQUENCE does not set the auto-increment flag.

### Check column roles in an existing table {#read-existing-keys}

This query distinguishes tables with similar names and shows only the properties of user columns. If necessary, add conditions for the database name and owner you identified above.

```sql
SELECT t.database_name, t.user_id, t.name AS table_name,
       c.id, c.name AS column_name, c.is_primary_key, c.is_not_null,
       c.is_auto_increment, c.nextval
FROM m$sys_tables t JOIN m$sys_columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'SENSOR_TAG'
  AND c.name NOT IN ('_ARRIVAL_TIME','_RID')
ORDER BY t.database_id, t.user_id, c.id;
```

For example, in a TAG table with a name, time and `SUMMARIZED` measurement, only the name shows `IS_PRIMARY_KEY=1`. All three columns show `IS_NOT_NULL=1`. This query does not tell you how many readings have distinct names and timestamps.

#### Automatic numbers and restarts {#automatic-numbers-and-restarts}

Do not rely on `NEXTVAL` alone to predict the next stored ID. Reading metadata does not reserve a number. In particular, a TRANSACTION table can show 0 for `NEXTVAL` even when it contains rows.

| Automatic numbering example | After inserting IDs 1 and 2 and restarting the server normally | Next inserted ID |
|---|---|---:|
| [LOOKUP](/dbms/tables/lookup/create-alter-drop/#create-lookup-auto-increment) | Both existing rows remain. | 3 |
| [VOLATILE](/dbms/tables/volatile/create-alter-drop/) | Definition retained, 0 rows | 1 |
| [TRANSACTION](/dbms/tables/transaction/create-alter-drop/) | Both committed rows remain. | 3 |

This table shows an isolated exercise without competing inserts. Do not restart a production server to test it. Check the [insert result ID](/dbms/sql/rowid/) for the value actually assigned.

### TAG metadata tables {#tag90}

```sql
SELECT t.name, x.table_id, x.meta_table_id
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x
WHERE t.database_id = x.database_id AND t.id = x.table_id;
```

`M$SYS_TAG_TABLES` has one row per TAG table. Registering 100 sensors does not create 100 rows here. Check [TAG METADATA](/dbms/tables/tag/tag-metadata/#metadata-query-tag) for the location and unit registered for each sensor. Use `COLUMN_ROLE` below to identify each user column’s role. For multiple databases, also check `DATABASE_ID`.

```sql
SELECT x.table_id, x.column_id, x.meta_column_id, x.column_role
FROM M$SYS_TAG_COLUMNS x
ORDER BY x.table_id, x.column_id;
```

`COLUMN_ID` identifies the source TAG column and `META_COLUMN_ID` its internal META column. `TAG_NAME` marks the sensor name and `METADATA` a user metadata column. Multiple readings can share a sensor name.

| What to find | Columns to use |
|---|---|
| Link the source TAG to its registration data. | `DATABASE_ID`, `TABLE_ID` and `META_TABLE_ID` in `M$SYS_TAG_TABLES` |
| Distinguish sensor names from user-defined attributes. | `COLUMN_ROLE`, `COLUMN_ID` and `META_COLUMN_ID` in `M$SYS_TAG_COLUMNS` |
| Source columns of an attribute index | Match `META_TABLE_ID` and `META_COLUMN_ID` to `TABLE_ID` and `COL_ID` in the index. See the [full example](#tag-join90). |

`M$SYS_TAG_COLUMNS` also has `DATABASE_ID` and `TABLE_ID`. Two columns in different tables with the same `COLUMN_ID` need not be the same column.

## Metadata tables {#metadata-tables}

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
| [M$SYS_STAGES](#stages) | Stage definitions and effective rights |
| [M$SYS_STAGE_GRANTS](#stage-grants) | Explicit grants per stage |
| [M$SYS_STAGE_USAGE](#stage-usage) | Managed storage usage |
| `M$SYS_VIEWS` | SQL text defining views |
| `M$SYS_USER_ACCESS` | User privileges per database and table. For checking DFQ read privileges see [verifying DFQ privileges](/dbms/operations/security/privileges/#verifying-dfq-privileges) |
| `M$RETENTION` | Retention policy information |
| `M$TABLES` | The M$ metadata tables themselves |
| `M$COLUMNS` | Columns of M$ metadata tables |

### Check column names of the metadata tables themselves {#check-column-names-of-the-metadata-tables-themselves}

To check for a misspelled schema name, inspect the **structure of metadata tables** in `M$TABLES` and `M$COLUMNS`. Use `M$SYS_TABLES` and `M$SYS_COLUMNS` for the definitions of your own application tables.

```sql
SELECT t.name AS view_name, c.id, c.name AS column_name
FROM m$tables t JOIN m$columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'M$SYS_INDEX_COLUMNS'
  AND c.name IN ('TABLE_ID','INDEX_ID','COL_ID','ORDINAL_POSITION','NAME')
ORDER BY c.id;
```

The query returns the **names** of five columns. It does not count indexes created on your tables.

| Metadata tables | What you can find |
|---|---|
| `M$TABLES` | `NAME`, `TYPE`, `DATABASE_ID`, `TABLESPACE_ID`, `DATABASE_NAME`, `ID`, `USER_ID`, `COLCOUNT`, `FLAG` |
| `M$COLUMNS` | `NAME`, `TYPE`, `DATABASE_ID`, `TABLESPACE_ID`, `ID`, `LENGTH`, `PRECISION`, `SCALE`, `TABLE_ID`, `FLAG` |
| Additional fields in `M$COLUMNS` | `PART_PAGE_COUNT`, `PAGE_VALUE_COUNT`, `MINMAX_CACHE_SIZE`, `MAX_CACHE_PART_COUNT`, `NEXTVAL` and `EMBEDDING_SPACE`. Some columns have different meanings depending on the build and type. |

## M$SYS_TABLES {#msys_tables}

Lists user-created tables and their types.

| Column | Type | Description |
|--------|------|------|
| `NAME` | VARCHAR | Table |
| `TYPE` | INTEGER | Table type |
| `ID` | LONG | Table identifier |
| `DATABASE_ID` | LONG | Logical database identifier |
| `TABLESPACE_ID` | LONG | Physical tablespace identifier |
| `USER_ID` | INTEGER | Identifier of the user who created the table |
| `DATABASE_NAME` | VARCHAR | Name of the logical database |
| `COLCOUNT` | INTEGER | Column count, possibly including hidden administrative columns |
| `FLAG` | INTEGER | Subtype (1 Tag Data, 2 Rollup, 4 Tag Meta, 8 Tag Stat) |

Do not use `COLCOUNT` to determine the number of values in an `INSERT`. A TAG table with just three declared columns for name, time and measurement can show 4 for `COLCOUNT` because it includes the internal `_RID`.

**TYPE values and table types**

| Value | Table type |
|----|------------|
| `0` | Log table |
| `1` | Fixed table |
| `3` | Volatile table |
| `4` | Lookup table |
| `5` | Key Value table |
| `6` | Tag table |
| `7` | View |
| `8` | TRANSACTION tables |

## M$SYS_COLUMNS {#msys_columns}

Lists table column definitions.

| Column | Type | Description |
|--------|------|------|
| `NAME` | VARCHAR | Column |
| `TYPE` | INTEGER | Column data type |
| `TABLE_ID` | LONG | Parent table identifier |
| `DATABASE_ID` | LONG | Logical database identifier |
| `TABLESPACE_ID` | LONG | Physical tablespace identifier |
| `ID` | INTEGER | Column identifier within the table. Compare with `COL_ID` in the index. |
| `LENGTH` | INTEGER | Maximum column length |
| `PRECISION` | INTEGER | Precision, the total number of digits for types such as DECIMAL |
| `SCALE` | INTEGER | Digits after the decimal point |
| `FLAG` | INTEGER | Column property flags. For keys and NULL constraints, check the dedicated property columns first. |
| `PAGE_VALUE_COUNT` | INTEGER | Values per page |
| `MAX_CACHE_PART_COUNT` | INTEGER | Setting for the number of partitions that can be cached |
| `EMBEDDING_SPACE` | VARCHAR | Embedding space name on builds with VECTOR support |
| `PART_PAGE_COUNT` | INTEGER | Pages per partition |
| `MINMAX_CACHE_SIZE` | LONG | MIN-MAX cache size |
| `DEFAULT_CLOCK` | VARCHAR(31) | {{< dbms_since "v9.0.0" >}} `CURRENT_TIMESTAMP(3)`, `CURRENT_DATE`, `LOCALTIME(6)` |
| `IS_PRIMARY_KEY` | INTEGER | {{< dbms_since "v9.0.0" >}} 1 for a primary key column |
| `IS_NOT_NULL` | INTEGER | {{< dbms_since "v9.0.0" >}} 1 if the column disallows NULL |
| `IS_AUTO_INCREMENT` | INTEGER | {{< dbms_since "v9.0.0" >}} 1 for automatic numbering |
| `NEXTVAL` | LONG | [Meaning by table type](/dbms/tables/lookup/sequence-column/) |

## M$SYS_INDEXES {#msys_indexes}

Lists index definitions.

| Column | Type | Description |
|--------|------|------|
| `NAME` | VARCHAR | Index name |
| `TYPE` | INTEGER | Index type |
| `TABLE_ID` | LONG | Parent table identifier |
| `DATABASE_ID` | LONG | Logical database identifier |
| `TABLESPACE_ID` | LONG | Physical tablespace identifier |
| `ID` | LONG | Index identifier |
| `COLCOUNT` | INTEGER | Number of index columns |
| `PART_VALUE_COUNT` | INTEGER | Values per partition |
| `KEY_COMPRESS` | INTEGER | Key compression setting |
| `PAGE_SIZE` | INTEGER | Index page size |
| `MAX_KEYWORD_SIZE` | SHORT | Keyword length setting for a KEYWORD index |
| `BITMAP_ENCODE` | SHORT | Encoding setting for a BITMAP index |
| `RDB_KIND` | VARCHAR | {{< dbms_since "v9.0.0" >}} PRIMARY, UNIQUE, NULL |
| `MAX_LEVEL` | INTEGER | Maximum LSM level |

## M$SYS_INDEX_COLUMNS {#msys_index_columns}

In a composite key, the first column has `ORDINAL_POSITION` equal to 1. `COL_ID` identifies a column in the source table, so its value can differ from the position in the index key. For example, if the table order is `a, b` and the key is `(b, a)`, the first key column is `b`.

| Column | Type | What to check |
|---|---|---|
| `DATABASE_ID` | LONG | Identifies the logical database. |
| `TABLESPACE_ID` | LONG | Identifies the physical tablespace. |
| `TABLE_ID` | LONG | Indexed table |
| `INDEX_ID` | LONG | Index corresponding to `M$SYS_INDEXES.ID` |
| `INDEX_TYPE` | INTEGER | Index type |
| `COL_ID` | INTEGER | Column corresponding to `M$SYS_COLUMNS.ID` |
| `NAME` | VARCHAR | Key column name |
| `TYPE` | INTEGER | Key column type |
| `ORDINAL_POSITION` | SHORT | One-based position in the index |

A multicolumn index has one row per column. Joining on `INDEX_ID` alone can mix columns with the same name from other databases or tables. See the [multiple-database example](#catalog-index-join).

### Tablespaces and storage locations {#tablespaces-and-storage-locations}

| Metadata tables | Columns and their meanings |
|---|---|
| `M$SYS_TABLESPACES` | Use `NAME`, `ID` and `DISK_COUNT` to find the tablespace name, ID and number of attached disks. |
| `M$SYS_TABLESPACE_DISKS` | Join `TABLESPACE_ID` to `ID` above. Use `ID`, `NAME`, `PATH`, `IO_THREAD_COUNT` and `VIRTUAL_DISK_COUNT` to inspect each disk’s configuration. |
| `M$SYS_TABLE_PROPERTY` | Use `ID`, `NAME` and `VALUE` for table-specific properties. For server-wide settings, see [V$PROPERTY](/dbms/reference/system-catalog/virtual/#vproperty). |

## M$SYS_USERS {#msys_users}

Lists registered users.

| Column | Type | Description |
|--------|------|------|
| `USER_ID` | INTEGER | User identifier |
| `NAME` | VARCHAR | Username |
| `PWD_POLICY_LEVEL` | INTEGER | Password policy level |
| `VALID_BEFORE` | VARCHAR | Account validity period |

### Views and account access {#views-and-account-access}

| Metadata tables | What to distinguish |
|---|---|
| `M$SYS_VIEWS` | Identify the view with `DB_NAME`, `USER_NAME` and `VIEW_NAME`. Find the source objects in `VIEW_SQL`. |
| `M$SYS_USER_ACCESS` | Use `DATABASE_ID` and `DB_NAME` together with `USER_NAME`, `OWNER_NAME` and `TABLE_NAME` to distinguish the grantee from the object owner. `PRIV` shows privilege information. |

A user’s table read privileges and server file read privileges are separate. For file paths and remote addresses, see [Check DFQ privileges](/dbms/operations/security/privileges/#verifying-dfq-privileges). Mask account names and business information in view definitions before sharing results.

## M$SYS_STAGES {#stages}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Stages](/dbms/stage/) visible to the caller across the instance. CAN_READ and CAN_WRITE reflect database rights. Check storage connectivity and access separately.

| Column | Type | Meaning |
|---|---|---|
| `STAGE_ID` | LONG | Definition ID. Changes on re-registration |
| `OWNER_ID` | LONG | Owner ID |
| `OWNER_NAME` | VARCHAR | Stage owner |
| `NAME` | VARCHAR | Stage name |
| `PROVIDER` | VARCHAR | Storage provider, such as LOCAL or S3 |
| `ACCESS_MODE` | VARCHAR | READ ONLY or READ WRITE |
| `LOCATION` | VARCHAR | Registered root, visible to SYS and the owner |
| `PROFILE` | VARCHAR | S3 profile name, visible to SYS and the owner |
| `CAN_READ` | INTEGER | Effective read access for the caller |
| `CAN_WRITE` | INTEGER | Effective write access for the caller |
| `COMMENT` | VARCHAR | Comment supplied at creation |
| `CREATED_TIME` | DATETIME | Creation time |
| `MODIFIED_TIME` | DATETIME | Last modification time |
| `ENABLED` | INTEGER | Enabled flag. At 0 even SYS cannot access files |
| `STAGE_TYPE` | VARCHAR | USER, INTERNAL, EXTERNAL |

```sql
SELECT OWNER_NAME, NAME, STAGE_TYPE, PROVIDER, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

Find writable stages before [managing files](/dbms/stage/privileges/#changes). Even with `CAN_READ=0`, a user can delete a file. Renaming also requires READ.

```sql
SELECT OWNER_NAME, NAME, PROVIDER, CAN_READ
FROM M$SYS_STAGES WHERE CAN_WRITE = 1 ORDER BY OWNER_NAME, NAME;
```

## M$SYS_STAGE_GRANTS {#stage-grants}

{{< dbms_since "v9.0.0" >}} Standard Edition

Each explicit grant occupies one row. SYS and the owner see all grants on the stage. Other users see only their own grants. Privileges derived from ownership have no separate rows.

| Column | Type | Meaning |
|---|---|---|
| `STAGE_ID` | LONG | ID of the stage covered by this grant |
| `OWNER_NAME` | VARCHAR | Stage owner |
| `STAGE_NAME` | VARCHAR | Stage name |
| `GRANTOR_NAME` | VARCHAR | Account that issued the grant |
| `GRANTEE_NAME` | VARCHAR | Account that received the grant |
| `PRIVILEGE` | VARCHAR | Explicit READ or WRITE grant |
| `GRANTED_TIME` | DATETIME | Grant time |

```sql
SELECT S.OWNER_NAME, S.NAME, S.ENABLED, S.ACCESS_MODE,
       G.GRANTEE_NAME, G.PRIVILEGE
FROM M$SYS_STAGES S JOIN M$SYS_STAGE_GRANTS G
  ON S.STAGE_ID = G.STAGE_ID
WHERE S.OWNER_NAME = 'SYS' AND S.NAME = 'REPORTS'
ORDER BY G.GRANTEE_NAME, G.PRIVILEGE;
```

After the [first exercise](/dbms/stage/quick-start/), ANALYST has separate READ and WRITE rows. Switching to READ ONLY retains the WRITE row. `CAN_WRITE` describes the caller, so connect as ANALYST to check that user’s effective rights.

## M$SYS_STAGE_USAGE {#stage-usage}

{{< dbms_since "v9.0.0" >}} Standard Edition

```sql
SELECT OWNER_ID, USED_BYTES, RESERVED_BYTES, USER_QUOTA, TOTAL_QUOTA
FROM M$SYS_STAGE_USAGE ORDER BY OWNER_ID;
```

All columns are LONG. OWNER_ID identifies the owner. The remaining columns give usage, reservations, owner limit and instance limit in bytes. SYS sees all owners. Others see only their totals. [Managed storage](/dbms/stage/usage/)

## M$RETENTION {#mretention}

Lists retention policy information.

| Column | Type | Description |
|--------|------|------|
| `USER_ID` | INTEGER | Policy owner ID |
| `POLICY_NAME` | VARCHAR | Policy name |
| `DURATION` | LONG | Retention period in seconds |
| `INTERVAL` | LONG | Deletion interval in seconds |

`DURATION` and `INTERVAL` also appear in SQL syntax. Enclose the column names in **double quotes** as shown below. Omitting the quotes can cause `ERR-02010`.

```sql
SELECT policy_name, "DURATION", "INTERVAL" FROM m$retention ORDER BY policy_name;

SELECT database_name, table_name, policy_name, state, last_deleted_time
FROM v$retention_job
ORDER BY database_name, table_name;
```

For example, `DURATION=86400` and `INTERVAL=60` specify one day of retention with cleanup every minute. If the first query shows a policy but the second does not list its table, check the assignment first. A job in `WAITING` with NULL in `LAST_DELETED_TIME` may still be waiting for its first run. Compare both results in the [LOG retention exercise](/dbms/tables/log/operations-lifecycle/#retention-log-policy).

## SQL examples {#sql-examples}

Replace the table name and connection account in the examples below with the actual values. If several objects share a name, use the first query on this page to identify the database and owner before proceeding. Column lists can contain hidden columns. To see only input columns, see [Query user columns](#read-existing-keys).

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

```

<a id="catalog-index-join"></a>

### Check index columns when tables share a name {#check-index-columns-when-tables-share-a-name}

```sql
SELECT t.database_name, t.user_id, t.name AS table_name,
       i.name AS index_name, k.name AS column_name,
       k.index_type, i.rdb_kind, k.ordinal_position
FROM m$sys_tables t
JOIN m$sys_indexes i
  ON i.database_id = t.database_id
 AND i.tablespace_id = t.tablespace_id
 AND i.table_id = t.id
JOIN m$sys_index_columns k
  ON k.database_id = i.database_id
 AND k.tablespace_id = i.tablespace_id
 AND k.table_id = i.table_id
 AND k.index_id = i.id
WHERE t.name = 'SENSOR_TAG'
ORDER BY t.database_id, t.user_id, i.name, k.ordinal_position;
```

A regular index can exist even if `RDB_KIND` is NULL in 9.0. To find indexes on metadata attributes of a source TAG table, see [Linking META tables](#tag-join90).

### Storage, user and policy lists {#storage-user-and-policy-lists}

```sql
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

Run as SYS in MACHBASEDB. Resolve internal tables by ID. Filter USER_ID as well if different owners have objects with the same name.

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

This mapping excludes time, measurement values and internal management columns. Sensor names can repeat across rows. The uniqueness of an internal META key does not extend to the measurement rows. For composite indexes, verify every column mapping and the order starting at 1. In Cluster, INDEX_ID can be 0 for several indexes. Compare DATABASE_ID and TABLE_ID as well.

```sql
DROP TABLE MB90_meta_sensor;
DROP TABLE MB90_meta_device;
```

### Existing applications {#existing-applications}

No data conversion is required. Existing column order and FLAG values remain intact. Select columns by name to tolerate additional attributes. JDBC and ODBC read the new fields on Native 4.0.5 and use the legacy lookup on 4.0.4. `getPrimaryKeys()` and `SQLPrimaryKeys()` report the TAG name as a logical key.

| FLAG | PRIMARY KEY | NOT NULL | AUTO_INCREMENT | TAG_NAME |
|---|---|---|---|---|
| 8.x | `0x00400000` | `0x00800000` | `0x00100000` | `0x08000000` |
