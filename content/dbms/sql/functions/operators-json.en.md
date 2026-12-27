---
type: dbms
title: JSON functions and path operators
weight: 40
toc: true
description: Choose whether to keep a whole object or extract a sensor property as a SQL value.
aliases:
  - /dbms/reference/sql/functions/operators-json/
  - /dbms-9.0/reference/sql/functions/operators-json/
---

Compare [JSON_SET](/dbms/sql/functions/json-set/) for a string with [JSON_SET_JSON](/dbms/sql/functions/json-set-json/) for an object or array. JSON null, a missing path, and SQL NULL are distinct cases. Check each during [restore verification](/dbms/cookbook/check-restore/).

{{< dbms_since >}}

Machbase provides functions and JSON dot notation for querying and modifying data in `JSON` columns.

[Set up equipment and event samples](/assets/dbms/en/functions/sensors.sql) · [Contents and cleanup](/dbms/sql/functions/sample-data/#sensors)

## Quick reference {#quick-reference}

| Function/Notation | Syntax | Description |
|-------------|------|------|
| JSON dot notation | `col.key` | Extract an object key's value |
| `JSON_EXTRACT` | `JSON_EXTRACT(doc, path)` | Extract a path value as a JSON string |
| `JSON_EXTRACT_STRING` | `JSON_EXTRACT_STRING(doc, path)` | Extract a path value as a string |
| `JSON_EXTRACT_INTEGER` | `JSON_EXTRACT_INTEGER(doc, path)` | Extract a path value as an integer |
| `JSON_EXTRACT_DOUBLE` | `JSON_EXTRACT_DOUBLE(doc, path)` | Extract a path value as a floating-point number |
| `JSON_TYPEOF` | `JSON_TYPEOF(doc, path)` | Check the type at a JSON path |
| `JSON_IS_VALID` | `JSON_IS_VALID(json_text)` | Validate a JSON string |
| `JSON_SET` | `JSON_SET(doc, path, scalar)` | Set a scalar value at a JSON path |
| `JSON_SET_JSON` | `JSON_SET_JSON(doc, path, json_text)` | Set a JSON subtree at a path |
| `JSON_REMOVE` | `JSON_REMOVE(doc, path)` | Remove a member at a JSON path |

The `path` argument to `JSON_TYPEOF` is required. Use `JSON_TYPEOF(doc, '$')` to check the type of
the entire document.

### Preserve digits when extracting numbers {#json-number}

Extract identifiers as strings to preserve every digit. `JSON_EXTRACT_INTEGER` returns NULL outside the valid LONG range (−9223372036854775807 to 9223372036854775807).

```sql
SELECT JSON_EXTRACT_STRING('{"x":18446744073709551615}', '$.x'),
       JSON_EXTRACT_INTEGER('{"x":18446744073709551615}', '$.x'),
       JSON_EXTRACT('{"x":1.23456789e-10}', '$.x');
```

The first column preserves `18446744073709551615`, the second is NULL and the third is `1.23456789e-10`.
`JSON_EXTRACT` may use exponent notation instead of the original spelling. `JSON_EXTRACT_DOUBLE` can round large integers. Both numeric extractors accept `"123"` but return NULL for `"123x"`.

---

## JSON dot notation {#json-dot-notation}

Append a dot (`.`) and key name to a JSON column to query that key's value.
Use this to access JSON members without writing a JSONPath string.

```sql
json_column.key
```

```sql
-- Extract a key from a JSON column
SELECT data.temperature AS temp FROM V2F_SENSOR_LOG;

-- Use in WHERE
SELECT * FROM V2F_SENSOR_LOG
 WHERE data.status = 'active';
```

Use `->` to specify a JSONPath string directly, as in `data -> '$.temperature'`. The initial `$` marks the root of the document. Both columns in the query below refer to the same reading.

```sql
SELECT data.temperature AS dot_value, data -> '$.temperature' AS path_value
FROM V2F_SENSOR_LOG ORDER BY ts;
```

The first two rows show 20 and 25, respectively. To compare or aggregate the values as numbers, choose a numeric result type with a function such as `JSON_EXTRACT_DOUBLE(data, '$.temperature')`.

---

## JSON_SET {#json_set}

Stores a SQL scalar as a JSON scalar at the specified document path.

```sql
JSON_SET(json_doc, path, scalar)
```

- `path` must be a full JSONPath, such as `$.key.subkey`.
- `JSON_SET(..., path, NULL)` stores JSON `null`.
- If the JSON document argument is SQL `NULL`, the result is SQL `NULL`.
- Array element updates such as `$.items[0]` are not supported.

```sql
Mach> SELECT JSON_SET('{"ship":{"status":"READY"}}', '$.ship.status', 'DONE');
{"ship":{"status":"DONE"}}

Mach> SELECT JSON_SET('{"count":0}', '$.count', 42);
{"count":42}
```

---

## JSON_SET_JSON {#json_set_json}

Parses the third argument as JSON text and stores an object or array subtree.

```sql
JSON_SET_JSON(json_doc, path, json_text)
```

- If the third argument is SQL `NULL`, the result is SQL `NULL`.
- Invalid JSON text causes an error.
- Array element updates are not supported.

```sql
Mach> SELECT JSON_SET_JSON('{"ship":{}}', '$.ship.owner', '{"name":"machbase"}');
{"ship":{"owner":{"name":"machbase"}}}

Mach> SELECT JSON_SET_JSON('{"tags":{}}', '$.tags.sensors', '[1,2,3]');
{"tags":{"sensors":[1,2,3]}}
```

---

## JSON_REMOVE {#json_remove}

Removes a member or subpath from a JSON document.

```sql
JSON_REMOVE(json_doc, path)
```

- `path` must be a full JSONPath.
- A missing path is a no-op.
- `JSON_REMOVE(..., '$')` is not allowed.
- If the JSON document argument is SQL `NULL`, the result is SQL `NULL`.

```sql
Mach> SELECT JSON_REMOVE('{"owner":{"name":"machbase","team":"db"}}', '$.owner.team');
{"owner":{"name":"machbase"}}

Mach> SELECT JSON_REMOVE('{"a":1,"b":2}', '$.a');
{"b":2}
```

---

## JSON insertion example {#json-insertion-example}

```sql
-- LOG table with a JSON column
CREATE LOG TABLE device_log (
    ts    DATETIME,
    data  JSON
);

-- Insert JSON data
INSERT INTO device_log VALUES (NOW, '{"temperature":23.5,"humidity":60,"status":"active"}');

-- Extract values with JSON dot notation
SELECT ts, data.temperature AS temp
  FROM device_log
 WHERE data.status = 'active';
```

---

## JSON support by table type {#json-support-by-table-type}

| Table Type | JSON Columns | JSON path query | Notes |
|------------|:---------:|:---------------:|------|
| TAG | O | O | Supports JSON columns and functions. A JSON column cannot serve as a primary key. |
| LOG | O | O | Fully supported |
| LOOKUP | O | O | Supports regular JSON columns without JSON path indexes. |
| VOLATILE | X | X | Cannot create JSON columns |
| TRANSACTION | O | O | Fully supported |

For details, see [JSON Support by Table Type](/dbms/tables/lookup/json-column-query/).
