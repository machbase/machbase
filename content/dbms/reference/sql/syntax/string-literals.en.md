---
type: docs
title: 'String literals and escapes'
weight: 450
toc: true
---

{{< dbms_since "v9.0.0" >}}

Enable this setting on the current connection to preserve backslashes in paths and regular
expressions. New connections default to `OFF`.

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT LENGTH('a\nb') AS ordinary_len, LENGTH(E'a\nb') AS escape_len;
SELECT 'C:\temp\new' AS file_path, 'it''s' AS quoted_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```

The first query returns 4 and 3. An `E` immediately before the quote enables escapes in either mode.

| SQL | OFF | ON |
|---|---|---|
| `'a\nb'` | newline | four characters |
| `'trail\'` | syntax error | `trail\` |
| `'it''s'` | `it's` | `it's` |
| `E'a\nb'` | newline | newline |

Double a single quote inside READ file names too. Both `''` and `E''` yield NULL. Pass bound values
unchanged because they bypass literal parsing.

## When the setting takes effect

ON and OFF ignore case and accept 1 and 0 respectively. Only statements prepared after a change use
the new setting. Prepared statements and stored views retain their existing constants.

| E'…' | Meaning |
|---|---|
| `\b`, `\f`, `\n`, `\r`, `\t` | Backspace, form feed, line feed, carriage return, tab |
| `\\`, `\'`, `\"`, `\/` | One character each |
| `\q`, `\x41` | Preserved including the backslash |

Script readers may treat the quote after a trailing backslash as escaped. Send each line separately
through an SDK. Expect `trail\`, 1 and `\q`.

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT 'trail\' AS path_end, LENGTH(E'\\') AS slash_len, E'\q' AS literal_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```
