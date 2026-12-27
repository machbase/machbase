---
type: dbms
title: LTRIM
weight: 266
toc: true
hiddenNav: true
funcgroup: Strings
description: Remove unwanted padding from the beginning of a code.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT LTRIM('007','0');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `7`

See also · [RTRIM](/dbms/sql/functions/rtrim/)

## Syntax and usage {#reference}

{{< dbms-cut >}}

For valid UTF-8 the pattern is a set of characters. Both `LTRIM('ABBA7','BA')` and `RTRIM('7ABBA','BA')` return `7`. Each consecutive A or B is removed regardless of order.

Removes characters present in the pattern string from the first argument. LTRIM scans from the left
and RTRIM from the right, stopping at the first character absent from the pattern. Returns NULL if
every character is removed.

If pattern is omitted, trims spaces (' ').

```sql
LTRIM(column_name, pattern)
RTRIM(column_name, pattern)
```

```sql
Mach> CREATE LOG TABLE trim_table1(name VARCHAR(10));
Created successfully.

Mach> INSERT INTO trim_table1 VALUES ('   smith   ');
1 row(s) inserted.

Mach> SELECT ltrim(name) FROM trim_table1;
ltrim(name)
---------------
smith
[1] row(s) selected.

Mach> SELECT rtrim(name) FROM trim_table1;
rtrim(name)
---------------
   smith
[1] row(s) selected.

Mach> SELECT ltrim(name, ' s') FROM trim_table1;
ltrim(name, ' s')
---------------------
mith
[1] row(s) selected.

Mach> SELECT rtrim(name, 'h ') FROM trim_table1;
rtrim(name, 'h ')
---------------------
   smit
[1] row(s) selected.

Mach> CREATE LOG TABLE trim_table2 (name VARCHAR(10));
Created successfully.

Mach> INSERT INTO trim_table2 VALUES ('ddckaaadkk');
1 row(s) inserted.

Mach> SELECT ltrim(name, 'dc') FROM trim_table2;
ltrim(name, 'dc')
---------------------
kaaadkk
[1] row(s) selected.

Mach> SELECT rtrim(name, 'dk') FROM trim_table2;
rtrim(name, 'dk')
---------------------
ddckaaa
[1] row(s) selected.

Mach> SELECT ltrim(name, 'dckak') FROM trim_table2;
ltrim(name, 'dckak')
------------------------
NULL
[1] row(s) selected.

Mach> SELECT rtrim(name, 'dckak') FROM trim_table2;
rtrim(name, 'dckak')
------------------------
NULL
[1] row(s) selected.
```
