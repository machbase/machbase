---
type: dbms-v2
title: JSON_REMOVE
weight: 251
toc: true
hiddenNav: true
funcgroup: JSON
description: Return a JSON document with the item at the specified path removed.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT JSON_REMOVE('{"temp":18,"id":7}', '$.temp');
```

**Result type for this input**  `JSON`

**Expected result**  `{"id":7}`

## Syntax and usage {#reference}

{{< v2-cut >}}

Removes a member or subpath from a JSON document.

```sql
JSON_REMOVE(json_doc, path)
```

```sql
Mach> SELECT JSON_REMOVE('{"owner":{"name":"machbase","team":"db"}}', '$.owner.team');
JSON_REMOVE('{"owner":{"name":"machbase","team":"db"}}', '$.owner.team')
--------------------------------------------------------------------------
{"owner":{"name":"machbase"}}
[1] row(s) selected.
```

**Notes**

- `path` must be a full JSONPath.
- If the path does not exist, the operation leaves the document unchanged.
- `JSON_REMOVE(..., '$')` is not allowed.
- A `NULL` JSON document argument produces SQL `NULL`.
