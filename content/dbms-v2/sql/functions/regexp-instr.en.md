---
type: dbms-v2
title: REGEXP_INSTR
weight: 290
toc: true
hiddenNav: true
funcgroup: Regular expressions
description: Locate the start of a pattern match in a string.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT REGEXP_INSTR('MOTOR-07','[0-9]+');
```

**Result type for this input**  `INTEGER`

**Expected result**  `7`

## Syntax and usage {#reference}

{{< v2-cut >}}

`REGEXP_INSTR` returns the 1-based position of a regular expression match, or `0` if
none exists.

```sql
REGEXP_INSTR(source, pattern[, position[, occurrence[, return_pos[, match_param]]]])
```

- `source` must be `VARCHAR`.
- `pattern` must be a constant `VARCHAR` regular expression.
- `position` and `occurrence` must be constant integers of at least `1`.
- `return_pos` must be a constant integer. `0` returns the start position and `1` returns the position after the match.
- `match_param` accepts `c` (default) or `i`.

```sql
SELECT REGEXP_INSTR('TechOnTheNet', 'The', 1, 1, 1, 'i');
```
