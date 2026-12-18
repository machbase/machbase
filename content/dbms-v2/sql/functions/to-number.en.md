---
type: dbms-v2
title: TO_NUMBER
weight: 324
toc: true
hiddenNav: true
funcgroup: Conversion
description: Convert a number received as text to a numeric value.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_NUMBER('17.5');
```

**Result type for this input**  `DOUBLE`

**Expected result**  `17.5`

See also · [TO_NUMBER_SAFE](/dbms-v2/sql/functions/to-number-safe/)

## Syntax and usage {#reference}

{{< v2-cut >}}

Converts a string to a number (double). If conversion fails, TO_NUMBER() returns an error and stops
the operation.

TO_NUMBER_SAFE() instead returns NULL on error, allowing the operation to continue.

```sql
TO_NUMBER(string_value)
TO_NUMBER_SAFE(string_value)
```

```sql
Mach> CREATE LOG TABLE number_table (id varchar(100));
Created successfully.

Mach> INSERT INTO number_table VALUES('10');
1 row(s) inserted.

Mach> INSERT INTO number_table VALUES('20');
1 row(s) inserted.

Mach> INSERT INTO number_table VALUES('30');
1 row(s) inserted.

Mach> SELECT TO_NUMBER(id) from number_table;
TO_NUMBER(id)
------------------------------
30
20
10
[3] row(s) selected.

Mach> CREATE LOG TABLE safe_table (id varchar(100));
Created successfully.

Mach> INSERT INTO safe_table VALUES('invalidnumber');
1 row(s) inserted.

Mach> SELECT TO_NUMBER(id) from safe_table;
TO_NUMBER(id)
------------------------------
[ERR-02145 : The string cannot be converted to number value.(invalidnumber)]
[0] row(s) selected.

Mach> SELECT TO_NUMBER_SAFE(id) from safe_table;
TO_NUMBER_SAFE(id)
------------------------------
NULL
[1] row(s) selected.
```
