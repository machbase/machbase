---
type: dbms-v2
title: JSON_SET_JSON
weight: 253
toc: true
hiddenNav: true
funcgroup: JSON
description: Set the value at a path to a JSON object or array without quoting it as a string.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT JSON_SET_JSON('{"temp":18}', '$.temp', '[18,20]');
```

**Result type for this input**  `JSON`

**Expected result**  `{"temp":[18,20]}`

## Syntax and usage {#reference}

{{< v2-cut >}}

Parses the third argument as JSON text and stores an object or array subtree.

```sql
JSON_SET_JSON(json_doc, path, json_text)
```

```sql
Mach> SELECT JSON_SET_JSON('{"ship":{}}', '$.ship.owner', '{"name":"machbase"}');
JSON_SET_JSON('{"ship":{}}', '$.ship.owner', '{"name":"machbase"}')
----------------------------------------------------------------------------
{"ship":{"owner":{"name":"machbase"}}}
[1] row(s) selected.
```

**Notes**

- `path` must be a full JSONPath.
- If the third argument is SQL `NULL`, the result is SQL NULL.
- Invalid JSON text causes an error.
- Support focuses on object paths.
- Array element updates are not supported.
