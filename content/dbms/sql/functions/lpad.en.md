---
type: dbms
title: LPAD
weight: 265
toc: true
hiddenNav: true
funcgroup: Strings
description: Pad a device number on the left to make a fixed-width identifier.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT LPAD('72',4,'0');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `0072`

See also · [RPAD](/dbms/sql/functions/rpad/)

## Syntax and usage {#reference}

{{< dbms-cut >}}

For valid UTF-8, `SUBSTR` positions and lengths and `LPAD` and `RPAD` target lengths count Unicode code points. `LENGTH` counts stored bytes. [Character position example](/dbms/sql/functions/instr/#reference)
Invalid UTF-8 uses byte units. A VARCHAR result must still fit in 32,768 bytes even when the character count fits.

Pads the left (LPAD) or right (RPAD) of an input string to the specified length.

The final char parameter is optional. The default padding character is a space (' ').
If the input is longer than the specified length, returns only that many characters from the
beginning without padding.

```sql
LPAD(str, len, padstr)
RPAD(str, len, padstr)
```

```sql
Mach> CREATE LOG TABLE pad_table (c1 integer, c2 varchar(15));
Created successfully.

Mach> INSERT INTO pad_table VALUES (1, 'Antonio');
1 row(s) inserted.

Mach> INSERT INTO pad_table VALUES (25, 'Johnathan');
1 row(s) inserted.

Mach> INSERT INTO pad_table VALUES (30, 'M');
1 row(s) inserted.

Mach> SELECT LPAD(to_char(c1), 5, '0') FROM pad_table;
LPAD(to_char(c1), 5, '0')
-----------------------------
00030
00025
00001
[3] row(s) selected.

Mach> SELECT RPAD(to_char(c1), 5, '0') FROM pad_table;
RPAD(to_char(c1), 5, '0')
-----------------------------
30000
25000
10000
[3] row(s) selected.

Mach> SELECT LPAD(c2, 5) FROM pad_table;
LPAD(c2, 5)
---------------
    M
Johna
Anton
[3] row(s) selected.

Mach> SELECT RPAD(c2, 5) FROM pad_table;
RPAD(c2, 5)
---------------
M
Johna
Anton
[3] row(s) selected.

Mach> SELECT RPAD(c2, 10, '***') FROM pad_table;
RPAD(c2, 10, '***')
-----------------------
M*********
Johnathan*
Antonio***
[3] row(s) selected.
```
