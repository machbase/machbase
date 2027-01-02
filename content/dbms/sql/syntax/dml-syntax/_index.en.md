---
type: dbms
title: INSERT, UPDATE, and DELETE
weight: 120
toc: true
description: Choose a statement for the target table type. Check how many rows it affects and whether the original data remains available.
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/
---

{{< dbms_since >}}

**Data manipulation language (DML)** includes SQL statements that add, change and remove rows.
Use `INSERT` to register a device, `UPDATE` to change its status and `DELETE` to remove records
that no longer need to be retained.

Updating one device's status, correcting a range of sensor readings, and clearing old logs each require different conditions. Start by checking the target table type and columns.

- To add one device, use [INSERT](#insert-into). If the key already exists, see [Handle a duplicate key](#on-duplicate-key-update).
- [Validate the input](#validation-and-name-mapping) before inserting multiple rows at once.
- Before running [UPDATE](#update) or [DELETE](#delete), query the same range. Afterward, check both the [affected row count](#dml-update-delete-affected-rows) and the actual values.

## DML support by table type {#dml-support-by-table-type}

| Statement | LOG | TAG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| INSERT | O | O | O | O | O |
| INSERT SELECT | O | O | O | O | O |
| UPDATE | - | O (tag and time-axis predicates, or metadata) | O (general predicates) | O (primary key predicates) | O |
| DELETE | O (retention predicates or all rows) | O (time or name predicates) | O (general predicates or all rows) | O (primary key predicates) | O |
| DELETE WHERE | - | O (tag/time-axis predicates) | O (general predicates) | O (primary key match) | O |
| TRUNCATE | O | - | - | - | O |

> LOG does not support UPDATE. For mutable data, use LOOKUP, VOLATILE, or TRANSACTION.

---

## INSERT INTO {#insert-into}

{{< sql_syntax name="insert" >}}

```text
insert_stmt ::=
    'INSERT INTO' table_name
    [ 'METADATA' ]
    [ '(' insert_column_list ')' ]
    'VALUES' '(' value_list ')'
    [ 'ON DUPLICATE KEY UPDATE' [ 'SET' set_list ] ]

insert_column_list ::= insert_target ( ',' insert_target )*
insert_target      ::= column_name | array_column_name '[' position ']'
value_list         ::= value ( ',' value )*
set_list           ::= column_name '=' value ( ',' column_name '=' value )*
```

If you specify a column list, provide values in that order. Omitted columns receive their defaults or [automatically generated numbers](/dbms/sql/syntax/auto-increment-syntax/). If neither applies, they receive NULL, and the insert fails if that violates `NOT NULL`. The server fills in `_ARRIVAL_TIME` on LOG tables when omitted. Specify `METADATA` to insert TAG attributes.

Use `sensor_log` and `sensors` from the [table definition examples](/dbms/sql/syntax/ddl-syntax/#examples).

```sql
-- Basic insert
INSERT INTO sensor_log VALUES (1, 'sensor-01', 23.5, 'OK');

-- Insert into specified columns
INSERT INTO sensor_log (name, value) VALUES ('sensor-01', 23.5);

-- Insert TAG metadata
INSERT INTO sensors METADATA (name, location, unit)
VALUES ('sensor-01', 'building-A', 'celsius');
```

<a id="array-element-target"></a>

### Insert values at selected array positions {#insert-values-at-selected-array-positions}

Machbase DBMS 9.0 lets you specify positions of a numeric `ARRAY` in the column list of `INSERT ... VALUES`. Positions start at 0. This example assumes you know only the first and fourth values.

```sql
CREATE LOG TABLE array_input (
    id INTEGER,
    channels INT32[4]
);

INSERT INTO array_input (id, channels[0], channels[3])
VALUES (1, 10, 40);
```

The stored array is `[10,null,null,40]`. Both `channels[1]` and `channels[2]` are NULL. The array itself is present.

You cannot specify both `channels` and `channels[0]` for one array, specify a position twice, or target a non-array column or an out-of-range position. `INSERT ... SELECT` and `UPDATE SET` do not accept a position after the target column name.

For other input methods, see [Numeric arrays](/dbms/sql/types/array/) and [Sparse ARRAY and selected-column Append APIs](/dbms/connect/data-input-load-export/array-append/).

### ON DUPLICATE KEY UPDATE {#on-duplicate-key-update}

Update the existing row if `INSERT ... VALUES` encounters a duplicate key. This clause cannot be combined with `INSERT ... SELECT`.

| Table type | How duplicates are identified | Support |
|---|---|---|
| TRANSACTION | PRIMARY KEY, single/composite UNIQUE INDEX | Standard Edition |
| LOOKUP | PRIMARY KEY | Supported |
| VOLATILE | PRIMARY KEY | Supported |
| TAG METADATA | Tag name primary key | Supported |
| Raw TAG data, LOG | - | Unsupported |

Without `SET`, the statement applies the incoming INSERT values to non-key columns. With `SET`, expressions on the right use the existing row with the matching key. LOOKUP, VOLATILE, and TRANSACTION do not allow changes to the primary key. For tag names and system-managed columns in TAG METADATA, follow the [TAG metadata update rules](/dbms/tables/tag/tag-metadata/).

```sql
-- If dev-001 exists, change only status and keep the existing ip
INSERT INTO devices (device_id, ip, status)
VALUES ('dev-001', '192.168.1.1', 'ONLINE')
ON DUPLICATE KEY UPDATE SET status = 'ONLINE';

-- The second statement updates both ip and status for dev-001
INSERT INTO devices (device_id, ip, status)
VALUES ('dev-001', '192.168.1.2', 'ONLINE')
ON DUPLICATE KEY UPDATE;
```

After both statements run in order on an empty `devices` table, there is just one `dev-001` row. Its `ip` is `192.168.1.2` and `status` is `ONLINE`.

Using this syntax on a table without a key for duplicate detection, changing the key, or using expressions such as `VALUES(col)` or `EXCLUDED.col` causes an error. For a UNIQUE conflict on TRANSACTION tables, see [TRANSACTION upsert](/dbms/tables/transaction/insert-on-duplicate-key-update/).

---

## INSERT SELECT {#insert-select}

### Validation and name mapping {#validation-and-name-mapping}

{{< sql_syntax name="insert-select" >}}

{{< dbms_since "v9.0.0" >}}

In Standard Edition, prefix the statement with `VALIDATE` to check SELECT output.
Use `BY NAME` before SELECT to match names.
`ON ERROR IGNORE` records rejected target rows and inserts valid rows.
These options do not apply to `INSERT ... VALUES`.

```text
[VALIDATE] INSERT INTO table_name [METADATA] [(column_list) | BY NAME]
[with_clause] select_stmt
[ON ERROR STOP | ON ERROR IGNORE]
```

[Inspect rejected rows in the exercise](/dbms/ingestion/validate-load/) · [Diagnose errors and retry](/dbms/files/read/troubleshooting/#load-errors)

[VALIDATE](/dbms/sql/syntax/validate/) · [BY NAME](/dbms/sql/syntax/validate/#mapping) · [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#copy-from)

### Basic syntax {#basic-syntax}

```text
insert_select_stmt ::=
    'INSERT INTO' table_name [ 'METADATA' ]
    [ '(' column_list ')' ]
    [ with_clause ]
    select_stmt
```

Inserts SELECT results into a table. Standard Edition allows `WITH` after the target table and column
list. Leading `WITH ... INSERT INTO ...` syntax is unsupported.

The following three examples are **alternatives, each requiring an empty target**. The LOG table `sensor_log_copy` has the same columns as `sensor_log`. Running all three statements in sequence can duplicate rows. The timestamp generated by the first statement can also cause out-of-order timestamps on the second copy.

```sql
-- Copy query results to another table
INSERT INTO sensor_log_copy SELECT * FROM sensor_log;

-- Insert explicit _arrival_time values in chronological order
INSERT INTO sensor_log_copy (_arrival_time, id, name, value)
SELECT _arrival_time, id, name, value FROM sensor_log ORDER BY _arrival_time;

-- Insert CTE results
INSERT INTO sensor_log_copy (id, name, value)
WITH filtered AS (
    SELECT id, name, value
    FROM sensor_log
    WHERE value >= 80
)
SELECT id, name, value FROM filtered;
```

Use these checks to compare row counts and timestamps after copying.

- Omitting `_ARRIVAL_TIME` automatically uses the INSERT execution time.
- For explicit LOG timestamp copies, insert into an empty target in ascending order, separately from other ingestion. Existing newer timestamps make input out of order even when the source is sorted. The default `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1` adjusts inverted timestamps to the previous stored time + 1 ns. 0 rejects them. Explicit input therefore does not unconditionally preserve source timestamps.
- An ordinary insert may truncate a value that exceeds the VARCHAR length. In 9.0, `VALIDATE` or `ON ERROR IGNORE` reports that row as `VALUE_TOO_LONG`. For example, copying `OK` and `ERR` into `VARCHAR(2)` with an ordinary insert stores `OK` and `ER`. Running `VALIDATE INSERT` on the same two rows reports one valid row and one rejection, with zero rows stored. Check UTF-8 byte counts before writing.
- LOG/TAG ingestion is outside TRANSACTION table ROLLBACK.

---

## UPDATE {#update}

{{< sql_syntax name="update" >}}

A direct TRANSACTION UPDATE can change primary-key values. The new key must be non-NULL and unique.

```text
update_stmt ::=
    'UPDATE' table_name 'SET' update_expr_list [ 'WHERE' predicate ]
  | 'UPDATE' table_name 'METADATA SET' update_expr_list 'WHERE' predicate

update_expr_list ::= column_name '=' value ( ',' column_name '=' value )*
```

| Table | UPDATE conditions |
|---|---|
| TRANSACTION | Omitting `WHERE` updates all rows |
| [LOOKUP](/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/) | Requires a primary key or a general predicate |
| VOLATILE | Requires a primary key match |
| [Raw TAG data](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/) | Specify both a tag selector and a time-axis condition |
| TAG metadata | Specify both `METADATA` and `WHERE` |

In the final example, `site` is a string column identifying a site. If `devices` from the [basic example](/dbms/sql/syntax/ddl-syntax/#examples) lacks this column, use only the first two statements.

```sql
-- Update a LOOKUP row
UPDATE devices SET status = 'OFFLINE' WHERE device_id = 'dev-001';

-- Update multiple columns
UPDATE devices SET ip = '10.0.0.1', status = 'ONLINE' WHERE device_id = 'dev-002';

-- Update multiple LOOKUP rows with a general predicate
UPDATE devices SET status = 'OFFLINE' WHERE site = 'SEOUL' AND status = 'READY';

```

### TAG data UPDATE {#tag-data-update}

In the following `sensors` table, the measurement `value` and status code `status` are **data columns**. Specify both a tag and a BASETIME condition to change them. If previously computed rollups must reflect the change, [recompute the affected intervals](/dbms/sql/syntax/rollup-rebuild-syntax/).

```sql
UPDATE sensors
   SET value = 101,
       status = 1
 WHERE name = 'sensor-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

`name` (PRIMARY KEY), `time` (BASETIME), and metadata columns cannot be SET targets in data UPDATE.

### UPDATE METADATA (TAG tables) {#update-metadata-tag-tables}

Here `status` is a **metadata column**. This schema differs from the status code example above. To update only tag attributes, use `UPDATE ... METADATA`.

```sql
-- Update multiple rows with a metadata predicate
UPDATE sensors METADATA
   SET status = 'DONE'
 WHERE status = 'READY';

-- Update by tag name
UPDATE sensors METADATA
   SET location = 'building-B'
 WHERE name = 'sensor-01';
```

---

## DELETE {#delete}

{{< sql_syntax name="delete" >}}

```text
-- LOG deletion by time or row count
delete_stmt ::=
    'DELETE FROM' table_name
    [ 'OLDEST' number 'ROWS'
    | 'EXCEPT' number ( 'ROWS' | time_unit )
    | 'BEFORE' datetime_expression ]
    [ 'WAIT' | 'NO WAIT' ]

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

LOG deletes a contiguous range starting with the oldest row. You cannot pick arbitrary rows for deletion.

> **Choose only one deletion example.** The first statement empties the entire table.
> For production data, keep a recovery copy and query the intended deletion range before executing the statement.

For LOG tables, `BEFORE t` includes the boundary and deletes rows with `_arrival_time <= t`. Use that same comparison to preview the affected rows. Periods such as `EXCEPT n DAY` use the current server time. The last insertion time and values in user-defined DATETIME columns do not determine this cutoff. See [Delete LOG data by retention period](/dbms/tables/log/operations-lifecycle/) for a before-and-after example.

```sql
-- Delete all data
DELETE FROM sensor_log;

-- Delete the oldest N rows
DELETE FROM sensor_log OLDEST 1000 ROWS;

-- Delete all but the latest N rows
DELETE FROM sensor_log EXCEPT 10000 ROWS;

-- Delete all but the latest N days
DELETE FROM sensor_log EXCEPT 7 DAY;

-- Delete through a timestamp, including the boundary
DELETE FROM sensor_log BEFORE TO_DATE('2024-01-01', 'YYYY-MM-DD');
```

**Deletion boundaries in 9.0**

A NULL or negative `DELETE ... BEFORE` boundary raises `ERR-02040` and deletes no rows. This includes typed numeric NULLs and BASEDISTANCE distances.
Some older builds could delete all rows with a NULL boundary. Stop automated cleanup before sending SQL if the cutoff is missing, and check the target count first.

### DELETE WHERE (LOOKUP/VOLATILE tables) {#delete-where-lookup-volatile-tables}

```text
delete_where_stmt ::=
    'DELETE FROM' table_name 'WHERE' predicate
```

LOOKUP accepts primary keys or general predicates. VOLATILE requires a primary key equality condition. Omitting `WHERE` in a [conditional LOOKUP delete](/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/) removes all rows. The second example below assumes a `site` column.

```sql
DELETE FROM devices WHERE device_id = 'dev-001';

-- Delete multiple LOOKUP rows with a general predicate
DELETE FROM devices WHERE status = 'EXPIRED' OR site = 'RETIRED';

-- Delete all LOOKUP rows
DELETE FROM devices;
```

### DELETE (TAG tables) {#delete-tag-tables}

```text
-- TAG: delete by name or time predicates
delete_from_tag_where_stmt ::=
    'DELETE FROM' table_name [ 'ROLLUP' ]
    'WHERE' predicate
    -- predicate: tag_name, tag_time, or both combined with AND
```

Time conditions accept `=`, `<`, `<=`, and `BETWEEN`. With only a name, the operation covers the entire history of that tag. With only a time condition, it covers that period for every tag. Add `ROLLUP` to delete aggregate data. This requires an associated [ROLLUP](/dbms/sql/syntax/rollup-syntax/). If it is missing, the operation raises `ERR-02684`. Removing `ROLLUP` from the statement can delete raw data.

```sql
-- Delete by TAG name
DELETE FROM tag WHERE name = 'sensor-01';

-- Delete by TAG name and time
DELETE FROM tag WHERE name = 'sensor-01' AND time < TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- Delete by time only
DELETE FROM tag WHERE time <= TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- Delete ROLLUP data
DELETE FROM tag ROLLUP WHERE name = 'sensor-01';
DELETE FROM tag ROLLUP WHERE time BETWEEN TO_DATE('2024-01-01','YYYY-MM-DD') AND TO_DATE('2024-02-01','YYYY-MM-DD');
```

### DELETE FROM TAG METADATA {#delete-from-tag-metadata}

```text
DELETE FROM table_name METADATA [ WHERE predicate ]
```

Delete metadata rows from a TAG table. If you omit `WHERE`, all metadata is targeted. You cannot delete metadata for tags that have data. Use the second statement below only when `status` is a metadata column.

```sql
DELETE FROM sensors METADATA WHERE name = 'sensor-01';
DELETE FROM sensors METADATA WHERE status = 'STOP';
DELETE FROM sensors METADATA;  -- Delete all metadata (only tags without actual data)
```

---

<a id="dml-update-delete-affected-rows"></a>

## UPDATE/DELETE affected rows {#update-delete-affected-rows}

Clients that run `UPDATE` or `DELETE` can retrieve the statement's affected row count. Both direct execution and prepared statements use the same rules.

`UPDATE` returns the number of rows matching `WHERE`. A matching row counts even if you assign its existing value again. On tables that allow `WHERE` to be omitted, omitting it counts every target row as a match.

`DELETE` returns the number of matching rows actually deleted. Repeating the same DELETE returns `0`
after the first execution has removed them.

```sql
CREATE LOOKUP TABLE device_state (
    id INTEGER PRIMARY KEY,
    value INTEGER
);

INSERT INTO device_state VALUES (1, 10);
INSERT INTO device_state VALUES (2, 10);

UPDATE device_state SET value = 20 WHERE id >= 1 AND id <= 2;
-- 2 row(s) updated.

UPDATE device_state SET value = 20 WHERE id >= 1 AND id <= 2;
-- 2 row(s) updated. (Repeated UPDATE with identical values)

UPDATE device_state SET value = 20 WHERE id = 999;
-- No row updated.

DELETE FROM device_state WHERE id = 1;
-- 1 row(s) deleted.

DELETE FROM device_state WHERE id = 1;
-- No row deleted.
```

The first two UPDATEs each report two rows. The third finds no match and prints `No row updated.`. Running the same DELETE twice reports one row and then zero rows.

Affected counts within a transaction reflect each statement at execution time. A later `ROLLBACK` does
not change the meaning of counts already returned.

---

## Related documentation {#related-documentation}

- [DDL Syntax Dictionary](/dbms/sql/syntax/ddl-syntax/) — Table creation and schema changes
- [SELECT Syntax Dictionary](/dbms/sql/syntax/select-syntax/) — Data queries
- [WITH / CTE Syntax](/dbms/sql/syntax/cte-syntax/) — INSERT SELECT with CTEs
- [TAG data UPDATE](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/) — Correcting tag data
- [TAG data UPDATE WHERE/SET constraints](/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/) — Supported conditions and target columns
- [Conditional LOOKUP updates](/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/) for general predicates
- [Conditional LOOKUP deletes](/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/) for general predicates
- [LOAD DATA INFILE](/dbms/sql/syntax/load-data-infile-syntax/) — Bulk CSV loading

## Defaults and NULL inputs {#defaults-and-null-inputs}

{{< dbms_since "v9.0.0" >}}

Omit a column from the INSERT target list to use its default. Explicitly inserting NULL in a nullable ordinary column stores NULL. An `AUTO_INCREMENT` column gets a new number. BOOLEAN columns also accept the integers 0 and 1.

[Insert example](/dbms/schema-design/schema-objects-definition/#schedule)
