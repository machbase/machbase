---
type: dbms
title: LEAST
weight: 260
toc: true
hiddenNav: true
funcgroup: Conditions and NULL
description: Find the smallest of several values in one row. Use MIN to compare values across rows.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT LEAST(3, 9, 4);
```

**Result type for this input**  `INTEGER`

**Expected result**  `3`

See also · [GREATEST](/dbms/sql/functions/greatest/)

## Syntax and usage {#reference}

{{< dbms-cut >}}

In a SELECT, an untyped call such as `LEAST(NULL, NULL)` can fail. With explicit types, `LEAST(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER))` returns NULL.

The common numeric type is independent of argument order. A NULL argument produces NULL.

| Input combination | Result |
|---|---|
| SHORT / INTEGER / USHORT / UINTEGER + FLOAT / DOUBLE | DOUBLE |
| LONG / ULONG + FLOAT / DOUBLE | DECIMAL |
| DECIMAL + numeric | DECIMAL |
| Signed + unsigned integer | An integer type covering both ranges, otherwise DECIMAL |

This preserves all digits of a LONG such as `9007199254740993`. Lossy DECIMAL conversion fails. Compare [CASE type rules](/dbms/sql/syntax/select-syntax/#case-number).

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
