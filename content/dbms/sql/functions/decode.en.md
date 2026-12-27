---
type: dbms
title: DECODE
weight: 231
toc: true
hiddenNav: true
funcgroup: Conditions and NULL
description: Turn device status codes into labels that operators can read.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT DECODE(1, 1, 'RUN', 0, 'STOP', 'UNKNOWN');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `RUN`

## Syntax and usage {#reference}

{{< dbms-cut >}}

With no matching branch and a NULL default, `INSERT` and `UPDATE` store NULL. Wrap the result in [NVL](/dbms/sql/functions/nvl/) to supply zero.

Compares a column value with search values and returns the corresponding return value for a match.
If none matches, returns default, or NULL if default is omitted.

```sql
DECODE(column, [search, return],.. default)
```

```sql
Mach> CREATE LOG TABLE decode_table (id1 VARCHAR(11));
Created successfully.

Mach> INSERT INTO decode_table VALUES('decodetest1');
1 row(s) inserted.

Mach> INSERT INTO decode_table VALUES('decodetest2');
1 row(s) inserted.

Mach> SELECT id1, DECODE(id1, 'decodetest1', 'result1', 'decodetest2', 'result2', 'DEFAULT') FROM decode_table;
id1          DECODE(id1, 'decodetest1', 'result1', 'decodetest2', 'result2', 'DEFAULT')
---------------------------------------------------------
decodetest2  result2
decodetest1  result1
[2] row(s) selected.

Mach> SELECT id1, DECODE(id1, 'codetest', 2, 99) FROM decode_table;
id1          DECODE(id1, 'codetest', 2, 99)
-----------------------------------------------
decodetest2  99
decodetest1  99
[2] row(s) selected.

Mach> SELECT DECODE(id1, 'decodetest1', 2) FROM decode_table;
DECODE(id1, 'decodetest1', 2)
--------------------------------
NULL
2
[2] row(s) selected.

Mach> SELECT DECODE(id1, 'codetest', 2) FROM decode_table;
DECODE(id1, 'codetest', 2)
-----------------------------
NULL
NULL
[2] row(s) selected.
```
