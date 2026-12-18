---
type: dbms-v2
title: JSON_SET
weight: 252
toc: true
hiddenNav: true
funcgroup: JSON
description: Set a scalar value at a path in a JSON object.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT JSON_SET('{"temp":18}', '$.temp', 20);
```

**Result type for this input**  `JSON`

**Expected result**  `{"temp":20}`

## Syntax and usage {#reference}

{{< v2-cut >}}

Stores a SQL scalar as a JSON scalar at the specified document path.

```sql
JSON_SET(json_doc, path, scalar)
```

```sql
Mach> SELECT JSON_SET('{"ship":{"status":"READY"}}', '$.ship.status', 'DONE');
JSON_SET('{"ship":{"status":"READY"}}', '$.ship.status', 'DONE')
--------------------------------------------------------------------------------
{"ship":{"status":"DONE"}}
[1] row(s) selected.
```

**Notes**

- `path` must be a full JSONPath.
- `JSON_SET(..., path, NULL)` stores JSON `null`.
- A `NULL` JSON document argument produces SQL `NULL`.
- A `NULL` or empty `path` causes an error.
- Support focuses on object paths.
- Updating an array element such as `$.items[0]` is unsupported.
