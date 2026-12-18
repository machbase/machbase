---
type: dbms-v2
title: UPPER
weight: 330
toc: true
hiddenNav: true
funcgroup: Strings
description: Normalize English letter codes to uppercase.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT UPPER('lineA');
```

**Result type for this input**  `VARCHAR`

**Expected result**  `LINEA`

## Syntax and usage {#reference}

{{< v2-cut >}}

Converts English letters to uppercase.

```sql
UPPER(string_value)
```

```sql
Mach> CREATE LOG TABLE upper_table(id INTEGER,name VARCHAR(10));
Created successfully.

Mach> INSERT INTO upper_table VALUES(1, '');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(2, 'James');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(3, 'sarah');
1 row(s) inserted.

Mach> INSERT INTO upper_table VALUES(4, 'THOMAS');
1 row(s) inserted.

Mach> SELECT id, UPPER(name) FROM upper_table;
id          UPPER(name)
----------------------------
4           THOMAS
3           SARAH
2           JAMES
1           NULL
[4] row(s) selected.
```
