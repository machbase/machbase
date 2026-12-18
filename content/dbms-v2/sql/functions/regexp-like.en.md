---
type: dbms-v2
title: REGEXP_LIKE
weight: 291
toc: true
hiddenNav: true
funcgroup: Regular expressions
description: Check whether a name matches the specified sensor code format.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT REGEXP_LIKE('MOTOR-07', '^MOTOR-[0-9]+$');
```

**Result type for this input**  `BOOLEAN`

**Expected result**  `TRUE`

## Syntax and usage {#reference}

{{< v2-cut >}}

`REGEXP_LIKE` tests whether a string matches a regular expression and returns a Boolean.
It is commonly used in `WHERE`.

```sql
REGEXP_LIKE(source, pattern)
REGEXP_LIKE(source, pattern, match_param)
```

- `source` must be `VARCHAR`.
- `pattern` must be a constant `VARCHAR` regular expression.
- The optional `match_param` argument must be a constant `VARCHAR`. Use `c` for case-sensitive matching (default) or `i` to ignore case.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT *
FROM V2F_SENSOR_TEXT
WHERE REGEXP_LIKE(message, 'error|warn', 'i');
```
