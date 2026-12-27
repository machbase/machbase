---
type: dbms
title: SUBSTR
weight: 307
toc: true
hiddenNav: true
funcgroup: Strings
description: Extract part of a path by specifying its starting position and length.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT SUBSTR('line07',5,2);
```

**Result type for this input**  `VARCHAR`

**Expected result**  `07`

## Syntax and usage {#reference}

{{< dbms-cut >}}

For valid UTF-8, `SUBSTR` positions and lengths and `LPAD` and `RPAD` target lengths count Unicode code points. `LENGTH` counts stored bytes. [Character position example](/dbms/sql/functions/instr/#reference)
Invalid UTF-8 uses byte units. A VARCHAR result must still fit in 32,768 bytes even when the character count fits.

Returns SIZE characters from a string column starting at START.

* START is 1-based. 0 returns NULL.
* If SIZE exceeds the remaining length, returns from START to the end of the string.
SIZE is optional and defaults to the string length.

```sql
SUBSTRING(column_name, start, [length])
```

```sql
Mach> CREATE LOG TABLE substr_table (c1 VARCHAR(10));
Created successfully.

Mach> INSERT INTO substr_table values('ABCDEFG');
1 row(s) inserted.

Mach> INSERT INTO substr_table values('abstract');
1 row(s) inserted.

Mach> SELECT SUBSTR(c1, 1, 1) FROM substr_table;
SUBSTR(c1, 1, 1)
--------------------
a
A
[2] row(s) selected.

Mach> SELECT SUBSTR(c1, 3, 3) FROM substr_table;
SUBSTR(c1, 3, 3)
--------------------
str
CDE
[2] row(s) selected.

Mach> SELECT SUBSTR(c1, 2) FROM substr_table;
SUBSTR(c1, 2)
-----------------
bstract
BCDEFG
[2] row(s) selected.

Mach> drop table substr_table;
Dropped successfully.

Mach> CREATE LOG TABLE substr_table (c1 VARCHAR(10));
Created successfully.

Mach> INSERT INTO substr_table values('ABCDEFG');
1 row(s) inserted.

Mach> SELECT SUBSTR(c1, 1, 1) FROM substr_table;
SUBSTR(c1, 1, 1)
--------------------
A
[1] row(s) selected.

Mach> SELECT SUBSTR(c1, 3, 3) FROM substr_table;
SUBSTR(c1, 3, 3)
--------------------
CDE
[1] row(s) selected.

Mach> SELECT SUBSTR(c1, 2) FROM substr_table;
SUBSTR(c1, 2)
-----------------
BCDEFG
[1] row(s) selected.
```
