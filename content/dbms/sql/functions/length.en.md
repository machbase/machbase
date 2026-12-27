---
type: dbms
title: LENGTH
weight: 261
toc: true
hiddenNav: true
funcgroup: Strings
description: Measure a string or binary value. Korean text can have different character and byte counts.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT LENGTH('MOTOR');
```

**Result type for this input**  `INTEGER`

**Expected result**  `5`

## Syntax and usage {#reference}

{{< dbms-cut >}}

For valid UTF-8, `SUBSTR` positions and lengths and `LPAD` and `RPAD` target lengths count Unicode code points. `LENGTH` counts stored bytes. [Character position example](/dbms/sql/functions/instr/#reference)
Invalid UTF-8 uses byte units. A VARCHAR result must still fit in 32,768 bytes even when the character count fits.

Returns the length of a string column in bytes, based on English (ASCII) characters.

```sql
LENGTH(column_name)
```

```sql
Mach> CREATE LOG TABLE length_table (id1 INTEGER, id2 DOUBLE, name VARCHAR(15));
Created successfully.

Mach> INSERT INTO length_table VALUES(1, 10, 'Around the Horn');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(NULL, 20, 'Alfreds Futterkiste');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(3, NULL, 'Antonio Moreno');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(4, 40, NULL);
1 row(s) inserted.

Mach> select * FROM length_table;
ID1         ID2                         NAME
-------------------------------------------------------------
4           40                          NULL
3           NULL                        Antonio Moreno
NULL        20                          Alfreds Futterk
1           10                          Around the Horn
[4] row(s) selected.

Mach> select id1 * 10 FROM length_table;
id1 * 10
-----------------------
40
30
NULL
10
[4] row(s) selected.

Mach> select * FROM length_table Where id1 > 1 and id2 < 50;
ID1         ID2                         NAME
-------------------------------------------------------------
4           40                          NULL
[1] row(s) selected.

Mach> select name || ' with null concat' FROM length_table;
name || ' with null concat'
------------------------------------
NULL
Antonio Moreno with null concat
Alfreds Futterk with null concat
Around the Horn with null concat
[4] row(s) selected.

Mach> select LENGTH(name) FROM length_table;
LENGTH(name)
---------------
NULL
14
15
15
[4] row(s) selected.
```
