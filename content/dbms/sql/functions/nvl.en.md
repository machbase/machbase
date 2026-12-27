---
type: dbms
title: NVL
weight: 277
toc: true
hiddenNav: true
funcgroup: Conditions and NULL
description: Supply a display value only for rows whose value is NULL.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT NVL(CAST(NULL AS INTEGER), 0);
```

**Result type for this input**  `INTEGER`

**Expected result**  `0`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Two NULL arguments yield NULL for every type. A selected NULL result in `DECODE` or `CASE` also stays NULL.
If an older build displayed zero for two NULL integers, specify the fallback explicitly. The results below are NULL and 0.

```sql
SELECT NVL(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER)) AS RAW_VALUE,
       NVL(NVL(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER)), 0) AS DISPLAY_VALUE;
```

Substitutes the specified value when the column is NULL. Otherwise, it returns the original value.

```sql
NVL(string1, replace_with)
```

```sql
Mach> CREATE LOG TABLE nvl_table (c1 varchar(10));
Created successfully.

Mach> INSERT INTO nvl_table VALUES ('Johnathan');
1 row(s) inserted.

Mach> INSERT INTO nvl_table VALUES (NULL);
1 row(s) inserted.

Mach> SELECT NVL(c1, 'Thomas') FROM nvl_table;
NVL(c1, 'Thomas')
---------------------
Thomas
Johnathan
```
