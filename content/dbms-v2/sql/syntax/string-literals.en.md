---
type: dbms-v2
title: String literals and escape sequences
weight: 450
toc: true
description: Preserve backslashes in file paths and regular expressions, and enter newlines and single quotes correctly.
original: /dbms/reference/sql/syntax/string-literals/
---

{{< dbms_since "v9.0.0" >}}

If a file path such as `C:\temp\new` introduces a tab or newline, check `STANDARD_CONFORMING_STRINGS`. Its default on new connections is `OFF`. Switching it `ON` for the current connection preserves backslashes in ordinary strings. Prefix strings that need escapes such as newlines with `E`.

```sql
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = ON;
SELECT LENGTH('a\nb') AS ordinary_len, LENGTH(E'a\nb') AS escape_len;
SELECT 'C:\temp\new' AS file_path, 'it''s' AS quoted_text;
ALTER SESSION SET STANDARD_CONFORMING_STRINGS = OFF;
```

In the first query, `ordinary_len` counts four characters, a, a backslash, n, and b. `escape_len` counts three, a, a newline, and b. Placing `E` immediately before the opening single quote enables escape processing regardless of the setting. In the second query, the two backslashes in the path remain and `quoted_text` displays `it's`.

| SQL | OFF | ON |
|---|---|---|
| `'a\nb'` | newline | Four characters |
| `'trail\'` | syntax error | `trail\` |
| `'it''s'` | `it's` | `it's` |
| `E'a\nb'` | newline | newline |

Double a single quote inside `READ` file names too. Both `''` and `E''` yield NULL. Pass bound values
unchanged because they bypass literal parsing.

## When the setting takes effect {#when-the-setting-takes-effect}

`ON` and `OFF` are case-insensitive and can also be specified as 1 and 0, respectively. The setting applies to SQL prepared after the change. Existing prepared statements and constants in created views keep their previous interpretation. To change it for an existing statement, change the setting and prepare the SQL again. Restore the original [session settings](/dbms-v2/sql/syntax/system-session-alter-syntax/#settings90) before returning a connection to the pool.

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
