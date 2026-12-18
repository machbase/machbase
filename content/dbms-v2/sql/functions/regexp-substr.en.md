---
type: dbms-v2
title: REGEXP_SUBSTR
weight: 293
toc: true
hiddenNav: true
funcgroup: Regular expressions
description: Extract the numeric part of a sensor name.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT REGEXP_SUBSTR('MOTOR-07','[0-9]+');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `07`

## Syntax and usage {#reference}

{{< v2-cut >}}

`REGEXP_SUBSTR` returns the substring matching a regular expression.

```sql
REGEXP_SUBSTR(source, pattern[, position[, occurrence[, match_param]]])
```

- `source` must be `VARCHAR`.
- `pattern` must be a constant `VARCHAR` regular expression.
- `position` and `occurrence` must be constant integers of at least `1`.
- `match_param` accepts `c` (default) or `i`.

```sql
SELECT REGEXP_SUBSTR('TechOnTheNet', 'a|e|i|o|u', 1, 2, 'i');
```
