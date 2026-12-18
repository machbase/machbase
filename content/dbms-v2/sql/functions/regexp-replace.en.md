---
type: dbms-v2
title: REGEXP_REPLACE
weight: 292
toc: true
hiddenNav: true
funcgroup: Regular expressions
description: Standardize the separators in device codes.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT REGEXP_REPLACE('line-07','-', '_');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `line_07`

## Syntax and usage {#reference}

{{< v2-cut >}}

`REGEXP_REPLACE` replaces text matching a regular expression.

```sql
REGEXP_REPLACE(source, pattern[, replacement[, position[, occurrence[, match_param]]]])
```

- `source` must be `VARCHAR`.
- `pattern` and `replacement` must be constant `VARCHAR` values.
- Omitting `replacement` removes matching text.
- `position` must be a constant integer of at least `1`.
- `occurrence` is a constant integer. `0` replaces all matches. A value greater than `0` replaces only the match at that occurrence.
- `match_param` accepts `c` (default) or `i`.

```sql
SELECT REGEXP_REPLACE('TechOnTheNet', 'a|e|i|o|u', 'Z', 1, 2, 'i');
```
