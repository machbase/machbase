---
type: dbms
title: Query and change TAG metadata
weight: 100
toc: true
description: Separate readings from current attributes and manage location, change times, JSON paths, and numeric arrays by tag.
nextstep: tables/tag/tagmetaimport
aliases:
  - /dbms/tag-table-usage/tag-metadata/
  - /dbms-9.0/tag-table-usage/tag-metadata/
---

{{< dbms_since >}}

You move a thermometer from floor 1 to floor 2. Change its location in `METADATA` to floor 2, and
a regular TAG query of yesterday’s history also shows the new location. If you need its location
at measurement time, record it in each observation or maintain a separate history with effective periods.

<a id="original-85-tag-metadata"></a>

## TAG metadata {#tag-metadata}

### Overview {#overview}

| What you need | Where to look or make a change |
|---|---|
| Registered sensors, including those with no readings yet | Use a [METADATA query](#metadata-query-tag) for one row per name |
| Reading and current location | Use a regular TAG query to see current attributes with each reading |
| When a registered attribute last changed | Specify `_LAST_UPDATE_TIME` explicitly. Distinguish it from the sensor measurement time. |
| Result of adding a numeric array with a default | Compare existing and new tags in [Add and drop ARRAY columns](#meta-array-default) |
| Owner and path in JSON device information | See [JSON metadata](#metadata-design-json) for path queries, indexes and partial updates |
| Change a registered sensor location or remove the registration | Check [attribute updates](#meta-update) and [deletion conditions](#meta-delete) |

The basic exercise uses `ch5_meta`. The JSON document and combined exercises use separate tables.
In the generic form `TAG METADATA`, replace `TAG` with the actual table name. To register a CSV
inventory of equipment in one operation, use [tagmetaimport](/dbms/tables/tag/tagmetaimport/).

### Define metadata columns {#define-metadata-columns}

Define metadata columns in the `METADATA (...)` clause of `CREATE TAG TABLE`.

```sql
CREATE TAG TABLE ch5_meta (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    location VARCHAR(100),
    status VARCHAR(20),
    srcip IPV4
);
```

Metadata columns hold only one row per tag name.

<a id="meta-array-default"></a>

### Add and drop ARRAY metadata columns {#add-and-drop-array-metadata-columns}

Standard Edition can add and drop numeric ARRAY columns in the METADATA
area of an existing TAG table.

```sql
INSERT INTO ch5_meta (name, time, value)
VALUES ('TEMP_OLD', TO_DATE('2026-09-05 00:00:00'), 10.0);

ALTER TABLE ch5_meta METADATA
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

INSERT INTO ch5_meta (name, time, value)
VALUES ('TEMP_NEW', TO_DATE('2026-09-05 00:00:01'), 20.0);

SELECT name, limits
  FROM ch5_meta METADATA
 ORDER BY name;
```

Continue with this section only if the preceding `ALTER TABLE … METADATA ADD COLUMN` succeeded.
If `ERR-02056` says that `LIMITS` cannot be found, verify that you added the column. Without that
column, the following index failure example also fails for the missing-column reason, making the
comparison invalid.

Neither sensor received an explicit `limits` value. The values differ according to when each sensor
was registered.

| Tag | Registration time | Result for `limits` |
|---|---|---|
| `TEMP_OLD` | Before adding the column | Specified default `[0.0000, NULL]`. First element 0, second element NULL. |
| `TEMP_NEW` | First reading inserted after column addition | Automatic registration skips the default, so the whole array is NULL |

If you omit the default when adding the column, existing tags also have NULL for the whole array.
In ordinary TAG queries, select the array column by name or use `SELECT *`. Array metadata columns
have no automatic index and do not allow explicit index creation.

```sql
-- Unsupported operation. An error is returned.
CREATE INDEX idx_sensor_limits ON ch5_meta METADATA(limits);
```

Specify `METADATA` when dropping a column as well.

```sql
ALTER TABLE ch5_meta METADATA DROP COLUMN (limits);
```

Ordinary ARRAY columns in TAG DATA can be declared in `CREATE TAG TABLE`, but
cannot be added with ALTER. See [Numeric ARRAY Types](/dbms/sql/types/array/)
for element types, cardinality, and DEFAULT rules.

### Insert metadata {#insert-metadata}

Use `INSERT INTO ... METADATA` to insert metadata.

```sql
INSERT INTO ch5_meta METADATA VALUES (
    'TEMP_001',
    'Building-A/F1',
    'READY',
    '192.168.0.11'
);
```

You can also specify a column list.

```sql
INSERT INTO ch5_meta METADATA (name, status, srcip, location)
VALUES ('TEMP_002', 'STOP', '192.168.0.12', 'Building-A/F2');
```

The first insert supplies values in declaration order. The second changes the order and names the
columns explicitly.

- Without a column list, VALUES follow the tag name and metadata declaration order.
- With a column list, values follow that list.
- NULL/DEFAULT handling for omitted input follows the DDL and input-path rules.
- The identifier is the TAG name column, declared as `name` in this example.
- Creating a metadata row automatically records server time in `_LAST_UPDATE_TIME`.

<a id="metadata-query-tag"></a>

### Query metadata {#query-metadata}

#### Query metadata only {#query-metadata-only}

Use `FROM TAG METADATA` for metadata-only queries.

```sql
SELECT name, location, status, srcip
  FROM ch5_meta METADATA
 ORDER BY name;
```

This query returns one row per tag name. If you completed the array exercise, `TEMP_OLD` and `TEMP_NEW`
were also registered automatically, giving four rows so far. If you skipped it, you see only `TEMP_001`
and `TEMP_002`.

```sql
SELECT *
  FROM ch5_meta METADATA
 ORDER BY name;
```

`SELECT *` and `table_alias.*` return only `NAME` and metadata columns.

System-managed columns such as `_LAST_UPDATE_TIME` do not appear in `SELECT *`.
Specify their names explicitly when needed.

#### Query the last modification time {#query-the-last-modification-time}

The system-managed `_LAST_UPDATE_TIME` column shows when the tag was registered or when a metadata
value last changed. To find the measurement time of the last inserted row, see [per-tag statistics](/dbms/tables/tag/query-analysis/#tag-stat-axis-schema).

##### Query methods {#query-methods}

Select `_LAST_UPDATE_TIME` by explicitly naming the column.

```sql
SELECT name, _last_update_time
  FROM ch5_meta METADATA;
```

You can select it alongside other metadata columns or use it in predicates.

```sql
SELECT name, location, status, _last_update_time
  FROM ch5_meta METADATA
 WHERE name = 'TEMP_001';
```

`SELECT *` and `table_alias.*` omit `_LAST_UPDATE_TIME`.

##### Automatic recording and update rules {#automatic-recording-and-update-rules}

When you register a new sensor, the server records `_LAST_UPDATE_TIME`.

```sql
INSERT INTO ch5_meta METADATA(name, location, status)
VALUES('TEMP_003', 'Building-A/F3', 'READY');
```

Changing `TEMP_003` from `READY` to `DONE` updates the modification time.

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE name = 'TEMP_003';
```

Setting the same sensor to `DONE` again leaves both the value and modification time unchanged.

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE name = 'TEMP_003';
```

Removing a nonexistent path from [JSON metadata](#metadata-design-json) also leaves the modification
time unchanged if the document does not change.

##### Restrictions on direct entry and updates {#restrictions-on-direct-entry-and-updates}

`_LAST_UPDATE_TIME` is system-managed. Users cannot insert or modify it directly.

Both statements below deliberately fail. Expect `ERR-02030` for `INSERT` and `ERR-02178` for `UPDATE`.
You can query this system column, but you cannot assign or update it.

```sql
INSERT INTO ch5_meta METADATA(name, location, status, _last_update_time)
VALUES('TEMP_004', 'Building-A/F4', 'READY', now);
```

```sql
UPDATE ch5_meta METADATA
   SET _last_update_time = now
 WHERE name = 'TEMP_003';
```

The next two CREATE statements also fail with `ERR-02115`. You cannot use `_LAST_UPDATE_TIME` for
a tag name column or metadata column. You cannot add the name with `ALTER TABLE ... METADATA ADD COLUMN`
or remove it with `DROP COLUMN` either.

```sql
CREATE TAG TABLE invalid_sensor (
    _last_update_time VARCHAR(128) PRIMARY KEY,
    time              DATETIME BASETIME,
    value             DOUBLE
);
```

```sql
CREATE TAG TABLE invalid_sensor_meta (
    name  VARCHAR(128) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    _last_update_time DATETIME
);
```

A name with the same prefix, such as `_LAST_UPDATE_TIME2`, is valid for a separate user column.

##### Time predicates and automatic index {#time-predicates-and-automatic-index}

An index on `_LAST_UPDATE_TIME` is provided automatically for time predicates.

```sql
SELECT name, location, _last_update_time
  FROM ch5_meta METADATA
 WHERE _last_update_time >= TO_DATE('2026-06-08 00:00:00')
 ORDER BY _last_update_time;
```

Only rows matching the date condition above are shown. The row count depends on the practice server’s
clock and the initial registration time. You do not need another index on the same column.

##### Using machloader and tagmetaimport {#using-machloader-and-tagmetaimport}

Include only the tag name and user metadata in [tagmetaimport](/dbms/tables/tag/tagmetaimport/)
input files and `machloader` format files. Omit `_ID` and `_LAST_UPDATE_TIME`.

The separate input format below declares only `location` and `status`. The earlier `ch5_meta` also
declared `srcip`. Check the destination column order before loading.

```text
TEMP_001,Building-A/F1,READY
TEMP_002,Building-A/F2,STOP
```

During import, the server fills `_LAST_UPDATE_TIME`. In regular LOG, LOOKUP and VOLATILE tables,
a user column with that name remains user-managed. TAG metadata’s automatic timestamp rules do not apply.

#### Query with data {#query-with-data}

Use ordinary `FROM TAG` to query time-series data using metadata predicates.

```sql
SELECT name, status, time, value
  FROM ch5_meta
 WHERE status = 'READY'
 ORDER BY name, time;
```

If you followed this example in order, the query above returns **0 rows**. The sensor `TEMP_001`
is `READY` but has only a registration and no readings. The array exercise supplied readings for `TEMP_OLD`
and `TEMP_NEW` but did not set `READY`. In the [complete example](#meta-complete) below, insert
a reading for `SHIP_001` too and verify one result row.

A regular TAG query displays the tag’s current attributes alongside each observation.

- `FROM TAG METADATA` cannot select DATA columns such as `TIME` or `VALUE`.
- `FROM TAG` reads observations. `FROM TAG METADATA` reads metadata.
- Internal `_ID` and `_RID` columns are unavailable in `TAG METADATA`.

<a id="meta-update"></a>

### Update metadata {#update-metadata}

Use `UPDATE TAG METADATA` to change metadata.

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE',
       srcip = '10.0.0.20'
 WHERE name = 'TEMP_001';
```

Metadata predicates can update multiple tags at once.

```sql
UPDATE ch5_meta METADATA
   SET status = 'DONE'
 WHERE status = 'READY';
```

Reapplying the same status leaves the modification time unchanged.

- Update targets are `NAME` and metadata columns.
- `UPDATE ... METADATA` cannot change DATA columns such as `TIME` or `VALUE`.
- Internal columns cannot be changed.
- `_LAST_UPDATE_TIME` changes only when metadata values actually change.

<a id="meta-delete"></a>

### Delete metadata {#delete-metadata}

Use `DELETE FROM TAG METADATA` to delete metadata.

To delete one tag's metadata, specify its name in `WHERE`.

```sql
DELETE FROM ch5_meta METADATA
 WHERE name = 'TEMP_002';
```

Metadata predicates can delete multiple tags at once.

```sql
DELETE FROM ch5_meta METADATA
 WHERE status = 'STOP';
```

{{< dbms_since "v8.5.0" >}} Supported in Cluster Edition.

{{< dbms_since "v8.5.4" >}} Supported in Standard Edition.

{{< callout type="warning" >}}
Omitting `WHERE` targets **all registrations** for deletion. Test the failure in the next statement
only while DATA still exists for `TEMP_OLD` and `TEMP_NEW` from the array exercise. If you skipped
that exercise, skip this statement too because it could succeed.
{{< /callout >}}

```sql
DELETE FROM ch5_meta METADATA;
```

If any selected tag still has observation rows, the entire metadata DELETE statement fails with `ERR-02324`.
Before running deletion statements, confirm that removing the data is safe.

The following two statements remove DATA first and then the registration. If you did not separately
insert readings for `TEMP_001`, the first deletion affects 0 rows and the second removes only the
registration.

```sql
DELETE FROM ch5_meta
 WHERE name = 'TEMP_001';

DELETE FROM ch5_meta METADATA
 WHERE name = 'TEMP_001';
```

<a id="metadata-design-json"></a>

### JSON metadata columns {#json-metadata-columns}

Metadata can contain `JSON` columns.

```sql
CREATE TAG TABLE ch5_meta_json (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    info JSON
);
```

For ship `SHIP_001`, set both the general status and the operational status inside the JSON document
to `READY`.

```sql
INSERT INTO ch5_meta_json METADATA VALUES (
    'SHIP_001',
    'READY',
    '{"name":"alpha","ship":{"status":"READY"}}'
);
```

The regular `status` column and the JSON path `$.ship.status` are stored independently. Updating
one leaves the other intact.

- Do not specify a length for `JSON` metadata columns.
- Inserting an invalid JSON string raises an error.
- A JSON document as a whole has no automatic index.

### When a JSON value does not change {#when-a-json-value-does-not-change}

```sql
SELECT name, _last_update_time FROM ch5_meta_json METADATA;
UPDATE ch5_meta_json METADATA
   SET info = JSON_REMOVE(info, '$.missing')
 WHERE name = 'SHIP_001';
SELECT name, _last_update_time FROM ch5_meta_json METADATA;
```

If a missing path leaves the stored value unchanged, the modification time also remains unchanged.

### Query JSON paths {#query-json-paths}

Query JSON metadata with the `->` operator.

```sql
SELECT name,
       info->'$.name',
       info->'$.ship.status'
  FROM ch5_meta_json METADATA
 WHERE info->'$.ship.status' = 'READY'
 ORDER BY name;
```

The result above has one row containing `SHIP_001`, `alpha` and `READY`. Next, apply the same condition
to regular data. Since `ch5_meta_json` contains only registrations, the **measurement query returns 0 rows**.
In the [complete example](#meta-complete), you also insert readings.

```sql
SELECT name, time, value
  FROM ch5_meta_json
 WHERE info->'$.ship.status' = 'READY'
 ORDER BY name, time;
```

#### Path notation {#path-notation}

`$.name` selects the top-level name, while `$.ship.status` selects `status` inside the `ship` object.
When a key itself contains a dot or hyphen, use brackets as shown below. The current document has
no keys named `ship.owner` or `ship-owner`, so each query returns one row containing NULL.

```sql
SELECT info->'$[''ship.owner'']'
  FROM ch5_meta_json METADATA;

SELECT info->'$[''ship-owner'']'
  FROM ch5_meta_json METADATA;
```

### JSON path indexes {#json-path-indexes}

#### Declare indexes at table creation {#declare-indexes-at-table-creation}

Index frequently queried JSON paths in the metadata definition.

```sql
CREATE TAG TABLE ch5_meta_json_indexed (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    info JSON INDEX('name', 'ship.status')
);
```

The following rules apply to strings inside `INDEX(...)`.

- `'name'` means `$.name`.
- `'ship.status'` means `$.ship.status`.
- Use full JSONPath for keys with special characters and for complex paths

The notation below is part of a metadata column definition. Use it inside the preceding `CREATE TAG TABLE` statement.

```text
INFO JSON INDEX('$[''ship.owner'']')
```

#### Add indexes after creation {#add-indexes-after-creation}

JSON path indexes can also be added after table creation.

```sql
CREATE INDEX idx_ship_owner
ON ch5_meta_json METADATA (info->'$.owner');
```

#### Drop an index {#drop-an-index}

In machsql, first check the indexes with the command below. Skip the command when using an SDK.

```text
SHOW INDEX idx_ship_owner;
```

Drop by name only the indexes you created in this exercise.

```sql
DROP INDEX idx_ship_owner;
```

Manage explicitly created indexes by their declared names. Run
`SHOW INDEX idx_ship_owner;` before DROP. After deletion, the same name refers
to a nonexistent object.

#### Index considerations {#index-considerations}

A path index can support string comparisons. First verify that **the path actually exists**. This
example deliberately queries the top-level path `$.status`. The sample stores the status under `$.ship.status`,
so the result is 0 rows. The previously indexed `ch5_meta_json_indexed` is a separate table and
is still empty.

```sql
SELECT name
  FROM ch5_meta_json METADATA
 WHERE info->'$.status' = 'READY';
```

Even for the same path, the comparison value’s type can change the execution plan.

| Comparison predicate | Check |
|---|---|
| `info->'$.num' = '10'` | String comparison can use the path index |
| `info->'$.num' = 10` | Numeric comparison may require a full scan |

This comparison assumes the document has a `num` path and a corresponding index.

### Partial JSON updates {#partial-json-updates}

A JSON function returns a new document value with the selected path changed. UPDATE stores that
result in the column. This is a logical update at the path level. It gives no guarantee about how
much of the physical file will be rewritten.

#### JSON_SET {#json_set}

Store a SQL scalar such as a string or number as the corresponding JSON value.

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_SET(info, '$.ship.status', 'DONE')
 WHERE name = 'SHIP_001';
```

#### JSON_SET_JSON {#json_set_json}

Parse the input string as JSON and store the resulting object or array.

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_SET_JSON(info, '$.owner', '{"name":"machbase","team":"db"}')
 WHERE name = 'SHIP_001';
```

#### JSON_REMOVE {#json_remove}

Removes a member or nested path.

```sql
UPDATE ch5_meta_json METADATA
   SET info = JSON_REMOVE(info, '$.owner.team')
 WHERE name = 'SHIP_001';
```

#### Partial update rules {#partial-update-rules}

| Predicate | Result |
|---|---|
| `JSON_SET(..., path, NULL)` | Store JSON `null` at the specified path |
| `JSON_SET_JSON(..., path, NULL)` | The function returns SQL NULL |
| The JSON document argument is SQL NULL | The function returns SQL NULL |
| The path is NULL or an empty string | Error |
| Use `JSON_REMOVE` on a nonexistent path | Leave the document unchanged |
| `JSON_REMOVE(..., '$')` | Removing the root document is not allowed |
| Update an array element path such as `$.items[0]` | Unsupported. Use partial updates for object paths. |

<a id="meta-complete"></a>

### Complete example {#complete-example}

```sql
CREATE TAG TABLE ch5_meta_complete (
    name VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
)
METADATA (
    status VARCHAR(20),
    srcip IPV4,
    info JSON INDEX('name', 'ship.status')
);

INSERT INTO ch5_meta_complete METADATA VALUES (
    'SHIP_001',
    'READY',
    '192.168.0.11',
    '{"name":"alpha","ship":{"status":"READY"}}'
);

INSERT INTO ch5_meta_complete VALUES ('SHIP_001', '2026-04-01 00:00:00', 10.5);

SELECT name, status, info
  FROM ch5_meta_complete METADATA;

SELECT name, time, value
  FROM ch5_meta_complete
 WHERE info->'$.ship.status' = 'READY';

CREATE INDEX idx_ship_owner
ON ch5_meta_complete METADATA (info->'$.owner');

UPDATE ch5_meta_complete METADATA
   SET info = JSON_SET(info, '$.ship.status', 'DONE')
 WHERE name = 'SHIP_001';

DROP INDEX idx_ship_owner;
```

When both the regular status and JSON status are `READY`, each query returns one row. The reading
is 10.5. The last `UPDATE` changes only the JSON status to `DONE`. Querying again with the same
JSON predicate returns 0 rows. The regular `status` column still holds `READY`.

### Summary {#summary}

- Use `FROM TAG METADATA` for metadata-only queries.
- Use `FROM TAG` to read DATA.
- Use `UPDATE/DELETE ... METADATA` to update or delete metadata.
- Change array metadata columns with `ALTER TABLE ... METADATA ADD/DROP COLUMN`
- Declare JSON metadata with `INFO JSON`.
- `_LAST_UPDATE_TIME` gives the last modification time of the registration. Specify its name explicitly when querying it.
- Create a JSON path index with `INFO JSON INDEX(...)` or `CREATE INDEX ... ON TAG METADATA (...)`.
- Use `JSON_SET`, `JSON_SET_JSON` and `JSON_REMOVE` for partial JSON changes.
- The server manages `_LAST_UPDATE_TIME` by the same rules in Standard and Cluster editions.

<a id="metadata-design-tag"></a>

## Clean up the exercise {#clean-up-the-exercise}

Unlike the full-deletion failure example, DROP removes the table, DATA, and METADATA.
Verify that these names belong to objects created for this exercise before executing.

```sql
DROP TABLE ch5_meta;
DROP TABLE ch5_meta_json;
DROP TABLE ch5_meta_json_indexed;
DROP TABLE ch5_meta_complete;
```

## Locate metadata tables {#locate-metadata-tables}

{{< dbms_since "v9.0.0" >}}

Look up TABLE_ID and META_TABLE_ID in `M$SYS_TAG_TABLES`, then inspect roles in `M$SYS_TAG_COLUMNS`.

[Catalog query](/dbms/reference/system-catalog/meta/#tag90)

## Checks after a failed change {#metadata-help}

For `ERR-02031` during concurrent operations, duplicate index names (`ERR-02058`) or blocked reads, follow the [steps for each error](/dbms/tables/tag/constraints-errors-troubleshooting/#metadata-conflict).
