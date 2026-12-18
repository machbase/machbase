---
type: dbms-v2
title: ROWNUM
weight: 295
toc: true
hiddenNav: true
funcgroup: Ranking and series
description: Number the rows of a query result. Check the sort order if you need consistent row numbers.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT ROWNUM(), id
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `ULONG`, `INTEGER`

| Row number | ID |
|---:|---:|
| 1 | 1 |
| 2 | 2 |
| 3 | 3 |
| 4 | 4 |
| 5 | 5 |

## Syntax and usage {#reference}

{{< v2-cut >}}

Numbers SELECT result rows.

Can be used inside SELECT subqueries and inline views. Assign an alias to ROWNUM() in an inline
view's select list to reference it externally.

```sql
ROWNUM()
```

**Allowed Clauses**

You can use ROWNUM() in the SELECT list, GROUP BY, and ORDER BY. WHERE and HAVING cannot call it directly. To filter by row number, calculate ROWNUM() in an inline view and reference it in the outer query.

| Allowed Clauses | Disallowed Clauses |
|--|--|
|Target List / GROUP BY / ORDER BY|WHERE / HAVING|

```sql
Mach> CREATE LOG TABLE rownum_table(c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
Created successfully.

Mach> INSERT INTO rownum_table VALUES(1, 1.0, '');
1 row(s) inserted.

Mach> INSERT INTO rownum_table VALUES(2, 2.0, 'Second Row');
1 row(s) inserted.

Mach> INSERT INTO rownum_table VALUES(3, 3.3, 'Third Row');
1 row(s) inserted.

Mach> INSERT INTO rownum_table VALUES(4, 4.3, 'Fourth Row');
1 row(s) inserted.

Mach> SELECT INNER_RANK, c3 AS NAME
    2 FROM   (SELECT ROWNUM() AS INNER_RANK, * FROM rownum_table)
    3 WHERE  INNER_RANK < 3;
INNER_RANK           NAME
------------------------------------
1                    Fourth Row
2                    Third Row
[2] row(s) selected.
```

**Effect of Sorting on Row Numbers**

With ORDER BY, ROWNUM() values in the select list may appear out of sequence because ROWNUM() is
evaluated before sorting. For sequential numbering, place the ordered query in an inline view and
call ROWNUM() in the outer SELECT.

```sql
Mach> CREATE LOG TABLE rownum_names(c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
Created successfully.

Mach> INSERT INTO rownum_names VALUES(1, 1.0, '');
1 row(s) inserted.

Mach> INSERT INTO rownum_names VALUES(2, 2.0, 'John');
1 row(s) inserted.

Mach> INSERT INTO rownum_names VALUES(3, 3.3, 'Sarah');
1 row(s) inserted.

Mach> INSERT INTO rownum_names VALUES(4, 4.3, 'Micheal');
1 row(s) inserted.

Mach> SELECT ROWNUM(), c2 AS SORT, c3 AS NAME
    2 FROM   ( SELECT * FROM rownum_names ORDER BY c3 );
ROWNUM()             SORT                        NAME
-----------------------------------------------------------------
1                    1                           NULL
2                    2                           John
3                    4.3                         Micheal
4                    3.3                         Sarah
[4] row(s) selected.
```
