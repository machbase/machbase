---
type: dbms-v2
title: LEAST
weight: 260
toc: true
hiddenNav: true
funcgroup: Conditions and NULL
description: Find the smallest of several values in one row. Use MIN to compare values across rows.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT LEAST(3, 9, 4);
```

**Result type for this input**  `INTEGER`

**Expected result**  `3`

See also · [GREATEST](/dbms-v2/sql/functions/greatest/)

## Syntax and usage {#reference}

{{< v2-cut >}}

Given multiple columns or values, LEAST returns the minimum and GREATEST the maximum.

The function requires at least two inputs. A NULL input produces NULL, so apply an appropriate conversion function first when a column needs a replacement value. An incomparable column such as BLOB or TEXT, or a failed conversion to a comparable type, causes an error.

```sql
LEAST(value_list, value_list,...)
GREATEST(value_list, value_list,...)
```

```sql
Mach> CREATE LOG TABLE lgtest_table(c1 INTEGER, c2 LONG, c3 VARCHAR(10), c4 VARCHAR(5));
Created successfully.

Mach> INSERT INTO lgtest_table VALUES (1, 2, 'abstract', 'ace');
1 row(s) inserted.

Mach> INSERT INTO lgtest_table VALUES (null, 100, null, 'bag');
1 row(s) inserted.

Mach> SELECT LEAST (c1, c2) FROM lgtest_table;
LEAST (c1, c2)
-----------------------
NULL
1
[2] row(s) selected.

Mach> SELECT LEAST (c1, c2, -1) FROM lgtest_table;
LEAST (c1, c2, -1)
-----------------------
NULL
-1
[2] row(s) selected.

Mach> SELECT GREATEST(c3, c4) FROM lgtest_table;
GREATEST(c3, c4)
--------------------
NULL
ace
[2] row(s) selected.

Mach> SELECT LEAST(c3, c4) FROM lgtest_table;
LEAST(c3, c4)
-----------------
NULL
abstract
[2] row(s) selected.

Mach> SELECT LEAST(NVL(c3, 'aa'), c4) FROM lgtest_table;
LEAST(NVL(c3, 'aa'), c4)
----------------------------
aa
abstract
[2] row(s) selected.
```
