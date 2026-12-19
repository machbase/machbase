---
type: dbms
title: Regular expressions and substring extraction
weight: 30
toc: true
description: Validate device codes, extract matching text, and replace selected characters.
aliases:
  - /dbms/reference/sql/functions/regex/
  - /dbms-9.0/reference/sql/functions/regex/
---

Use [REGEXP_LIKE](/dbms/sql/functions/regexp-like/) to check that `MOTOR-07` matches a format. Use [REGEXP_SUBSTR](/dbms/sql/functions/regexp-substr/) to extract just the digits, `07`, or [REGEXP_INSTR](/dbms/sql/functions/regexp-instr/) to find the position of the first digit.

{{< dbms_since >}}

Machbase provides PCRE (Perl Compatible Regular Expressions) functions. All regular expression
functions operate only on `VARCHAR` columns.

[Set up equipment and event samples](/assets/dbms/en/functions/sensors.sql) · [Contents and cleanup](/dbms/sql/functions/sample-data/#sensors)

## Quick reference {#quick-reference}

| Function | Syntax | Description |
|------|------|------|
| REGEXP_LIKE | `REGEXP_LIKE(src, pat [, flag])` | Test for a pattern match |
| REGEXP_INSTR | `REGEXP_INSTR(src, pat [, pos [, occ [, ret [, flag]]]])` | Return the match position |
| REGEXP_SUBSTR | `REGEXP_SUBSTR(src, pat [, pos [, occ [, flag]]])` | Extract a matching substring |
| REGEXP_REPLACE | `REGEXP_REPLACE(src, pat [, repl [, pos [, occ [, flag]]]])` | Replace matching text |

### match_param (common parameter) {#match-param-common-parameter}

| Value | Description |
|----|------|
| `'c'` | Case-sensitive (default) |
| `'i'` | Case-insensitive |

---

## REGEXP_LIKE {#regexp_like}

Test whether a string matches a regular expression. A `WHERE` clause keeps only matching rows. In Machbase 9.0, the result type is `BOOLEAN`. The three columns below return `true`, `false`, and `NULL` in that order.

```sql
SELECT REGEXP_LIKE('MOTOR-07', '^MOTOR'),
       REGEXP_LIKE('PUMP-07', '^MOTOR'),
       REGEXP_LIKE(CAST(NULL AS VARCHAR(20)), '^MOTOR');
```

```sql
REGEXP_LIKE(source, pattern)
REGEXP_LIKE(source, pattern, match_param)
```

- `source` is the `VARCHAR` column or expression to test.
- `pattern` is a constant `VARCHAR` regular expression.
- Set `match_param` to `'c'` for case-sensitive matching (default) or `'i'` to ignore case.

```sql
-- Query messages containing 'error' or 'warn', ignoring case
SELECT *
  FROM V2F_SENSOR_TEXT
 WHERE REGEXP_LIKE(message, 'error|warn', 'i');

-- Query codes starting with digits
SELECT *
  FROM V2F_EVENT_LOG
 WHERE REGEXP_LIKE(code, '^[0-9]+');

-- Find email addresses that match the sample format.
SELECT name
  FROM V2F_USERS
 WHERE REGEXP_LIKE(email, '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$');
```

---

## REGEXP_INSTR {#regexp_instr}

Returns the position of a match, or `0` if none exists. Positions are 1-based.

```sql
REGEXP_INSTR(source, pattern)
REGEXP_INSTR(source, pattern, position)
REGEXP_INSTR(source, pattern, position, occurrence)
REGEXP_INSTR(source, pattern, position, occurrence, return_pos)
REGEXP_INSTR(source, pattern, position, occurrence, return_pos, match_param)
```

| Parameter | Description |
|---------|------|
| `source` | `VARCHAR` to search |
| `pattern` | Constant `VARCHAR` regular expression |
| `position` | Starting position (minimum 1, default 1) |
| `occurrence` | Match number to find (minimum 1, default 1) |
| `return_pos` | `0` returns the start position. `1` returns the position after the match. |
| `match_param` | `'c'` or `'i'` |

```sql
-- Position after the first 'The' match, ignoring case
SELECT REGEXP_INSTR('TechOnTheNet', 'The', 1, 1, 1, 'i');
-- Result: 10 (position after 'The')
```

---

## REGEXP_SUBSTR {#regexp_substr}

Returns the substring matching the regular expression, or NULL if none exists.

```sql
REGEXP_SUBSTR(source, pattern)
REGEXP_SUBSTR(source, pattern, position)
REGEXP_SUBSTR(source, pattern, position, occurrence)
REGEXP_SUBSTR(source, pattern, position, occurrence, match_param)
```

| Parameter | Description |
|---------|------|
| `source` | `VARCHAR` to search |
| `pattern` | Constant `VARCHAR` regular expression |
| `position` | Starting position (minimum 1, default 1) |
| `occurrence` | Match number to find (minimum 1, default 1) |
| `match_param` | `'c'` or `'i'` |

```sql
-- Extract the second vowel, ignoring case
SELECT REGEXP_SUBSTR('TechOnTheNet', 'a|e|i|o|u', 1, 2, 'i');
-- Returns 'O'

-- Extract the first octet of an IP address
SELECT REGEXP_SUBSTR(ip_str, '[0-9]+', 1, 1) FROM V2F_LOG_TABLE;

-- Extract an error code from a log
SELECT REGEXP_SUBSTR(message, 'ERR-[0-9]+') FROM V2F_EVENT_LOG;
```

---

## REGEXP_REPLACE {#regexp_replace}

Replaces matching text with the specified string.

```sql
REGEXP_REPLACE(source, pattern)
REGEXP_REPLACE(source, pattern, replacement)
REGEXP_REPLACE(source, pattern, replacement, position)
REGEXP_REPLACE(source, pattern, replacement, position, occurrence)
REGEXP_REPLACE(source, pattern, replacement, position, occurrence, match_param)
```

| Parameter | Description |
|---------|------|
| `source` | Target `VARCHAR` |
| `pattern` | Constant `VARCHAR` regular expression |
| `replacement` | Replacement string. Omit it to remove the matched text. |
| `position` | Starting position (minimum 1, default 1) |
| `occurrence` | `0` replaces every match (default). A positive n replaces only the nth match. |
| `match_param` | `'c'` or `'i'` |

```sql
-- Replace the second vowel with 'Z', ignoring case
SELECT REGEXP_REPLACE('TechOnTheNet', 'a|e|i|o|u', 'Z', 1, 2, 'i');
-- Returns 'TechZnTheNet'

-- Remove all digits
SELECT REGEXP_REPLACE(code, '[0-9]', '') FROM V2F_LOG_TABLE;

-- Normalize consecutive whitespace to one space
SELECT REGEXP_REPLACE(message, '\s+', ' ') FROM V2F_EVENT_LOG;
```

---

## PCRE basics {#pcre-basics}

| Pattern | Description | Example |
|------|------|------|
| `.` | Any one character | `a.c` → abc, aXc |
| `*` | Zero or more repetitions | `ab*c` → ac, abc, abbc |
| `+` | One or more repetitions | `ab+c` → abc, abbc |
| `?` | Zero or one occurrence | `colou?r` → color, colour |
| `^` | Start of string | `^error` |
| `$` | End of string | `\.log$` |
| `[abc]` | Character class | `[aeiou]` |
| `[^abc]` | Negated character class | `[^0-9]` |
| `\d` | Digit (`[0-9]`) | `\d+` |
| `\w` | Word character | `\w+` |
| `\s` | Whitespace | `\s+` |
| `a\|b` | a or b | `error\|warn` |
| `(abc)` | Group | `(foo)+` |
| `{n,m}` | n to m repetitions | `\d{3,5}` |

---

## Comparison with SEARCH / ESEARCH {#comparison-with-search-esearch}

| Feature | REGEXP_LIKE | SEARCH / ESEARCH |
|------|:-----------:|:----------------:|
| Applicable Type | `VARCHAR` | `TEXT` (full-text index) |
| Regex support | O (PCRE) | X (keyword search) |
| Index use | X | O |
| Large text volumes | Limited | Recommended |

For keyword searches over large text volumes, `TEXT` and `SEARCH` provide better performance. Use
`VARCHAR` and `REGEXP_LIKE` when regex pattern matching is required.
